import { NextResponse } from 'next/server';
import type { ZodError } from 'zod';
import { logger, newRequestId } from './logger';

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

export function fail(
  message: string,
  status = 400,
  code = 'bad_request',
  details?: unknown
): NextResponse<ApiErr> {
  return NextResponse.json({ ok: false, error: { code, message, details } }, { status });
}

export function fromZod(err: ZodError): NextResponse<ApiErr> {
  return fail('参数不合法', 422, 'validation_error', err.flatten());
}

/** 统一的 404 */
export function notFound(message = '资源不存在'): NextResponse<ApiErr> {
  return fail(message, 404, 'not_found');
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
    const fields = { status: res.status, durationMs };
    if (durationMs > SLOW_MS) log.warn('slow request', fields);
    else log.info('request', fields);

    res.headers.set('x-request-id', requestId);
    return res;
  } catch (e) {
    const durationMs = Date.now() - started;
    log.error('unhandled error', { durationMs, err: e });
    const res = fail('服务器内部错误', 500, 'internal_error');
    res.headers.set('x-request-id', requestId);
    return res;
  }
}
