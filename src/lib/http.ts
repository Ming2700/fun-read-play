import { NextResponse } from 'next/server';
import type { ZodError } from 'zod';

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

/** 包装 handler 的异常，避免堆栈泄漏到响应 */
export async function guard(fn: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await fn();
  } catch (e) {
    console.error('[api] unhandled:', e);
    return fail('服务器内部错误', 500, 'internal_error');
  }
}
