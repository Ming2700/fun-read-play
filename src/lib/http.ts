import { NextResponse } from 'next/server';
import type { ZodError } from 'zod';
import { logger, newRequestId } from './logger';
import { ERROR_CODES, statusOf, toAppError, userMessageOf, type ErrorCode } from './errors';
import { check as rateCheck, clientIp } from './rate-limit';
import { metrics } from './metrics';

/** 慢请求阈值：超过即以 warn 级别记录，便于排查性能退化 */
const SLOW_MS = Number(process.env.SLOW_REQUEST_MS || 500);

export interface ApiOk<T> {
  ok: true;
  data: T;
}

export interface ApiErr {
  ok: false;
  error: { code: string; message: string; details?: unknown };
}

export function ok<T>(data: T, init?: ResponseInit): NextResponse<ApiOk<T>> {
  return NextResponse.json({ ok: true, data }, init);
}

/**
 * 失败响应。两种用法：
 *   fail('not_found')                      —— 错误码，HTTP 状态与用户文案自动映射
 *   fail('自定义消息', 400, 'not_found')    —— 兼容旧调用
 */
export function fail(
  messageOrCode: string,
  status?: number,
  code?: string,
  details?: unknown
): NextResponse<ApiErr> {
  const knownCodes = Object.values(ERROR_CODES) as string[];
  const isCode = knownCodes.includes(messageOrCode);
  const finalCode = (code || (isCode ? messageOrCode : 'bad_request')) as ErrorCode;
  const resolvedStatus = status ?? (isCode ? statusOf(finalCode) : 400);

  return NextResponse.json(
    {
      ok: false as const,
      error: {
        code: finalCode,
        message: isCode ? userMessageOf(finalCode) : messageOrCode,
        details
      }
    },
    { status: resolvedStatus }
  );
}

export function fromZod(err: ZodError): NextResponse<ApiErr> {
  return fail('参数不合法', 422, 'validation_error', err.flatten());
}

/** 统一的 404 */
export function notFound(message = '资源不存在'): NextResponse<ApiErr> {
  return fail(message, 404, 'not_found');
}

/**
 * 限流检查：在路由处理函数开头显式调用
 *
 *   const limited = rateLimit(req, 'write', 'scores');
 *   if (limited) return limited;
 *
 * 返回 null 表示放行，返回 NextResponse 表示应直接返回该响应（429）。
 */
export function rateLimit(
  req: Request,
  kind: 'read' | 'write' = 'read',
  action?: string
): NextResponse<ApiErr> | null {
  const ip = clientIp(req);
  const key = action ? `ip:${ip}:${action}` : `ip:${ip}:${kind}`;
  const verdict = rateCheck(key, kind);
  if (verdict.allowed) return null;

  metrics.rateLimited(action ?? kind);

  return NextResponse.json(
    {
      ok: false as const,
      error: {
        code: ERROR_CODES.RATE_LIMITED,
        message: userMessageOf(ERROR_CODES.RATE_LIMITED)
      }
    },
    {
      status: 429,
      headers: { 'retry-after': String(Math.ceil(verdict.retryAfterMs / 1000)) }
    }
  );
}

/**
 * 包装 handler：统一请求 ID、耗时日志、异常兜底。
 *
 * - 每个响应带 x-request-id，前端报错时可带上，便于日志串联
 * - 超过 SLOW_MS 的请求以 warn 记录（默认 500ms）
 * - 未捕获异常只回 internal_error，堆栈仅进日志
 */
export async function guard(
  fn: () => Promise<NextResponse>,
  meta: { route?: string } = {}
): Promise<NextResponse> {
  const requestId = newRequestId();
  const started = Date.now();
  const log = logger.child({ module: 'api', requestId, ...(meta.route ? { route: meta.route } : {}) });

  try {
    const res = await fn();
    const durationMs = Date.now() - started;
    metrics.httpRequest(meta.route ?? 'unknown', res.status, durationMs);
    const fields = { status: res.status, durationMs };
    if (durationMs > SLOW_MS) log.warn('slow request', fields);
    else log.info('request', fields);

    res.headers.set('x-request-id', requestId);
    return res;
  } catch (e) {
    const durationMs = Date.now() - started;
    const appErr = toAppError(e);
    metrics.httpRequest(meta.route ?? 'unknown', appErr.status, durationMs);
    log.error('unhandled error', { durationMs, code: appErr.code, err: e });

    const res = NextResponse.json(
      {
        ok: false as const,
        error: {
          code: appErr.code,
          // 4xx 给可读信息，5xx 只给通用提示
          message: appErr.expose ? appErr.message : userMessageOf(appErr.code),
          ...(appErr.expose && appErr.details ? { details: appErr.details } : {})
        }
      },
      { status: appErr.status }
    );
    res.headers.set('x-request-id', requestId);
    return res;
  }
}
