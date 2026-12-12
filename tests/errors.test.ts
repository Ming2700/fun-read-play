import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NextResponse } from 'next/server';
import {
  ERROR_CODES,
  AppError,
  statusOf,
  toAppError,
  userMessageOf
} from '../src/lib/errors';
import { fail, ok, guard, fromZod } from '../src/lib/http';
import { resetLogBuffer } from '../src/lib/logger';
import { z } from 'zod';

describe('错误码', () => {
  it('每个错误码都有状态码与用户文案', () => {
    for (const code of Object.values(ERROR_CODES)) {
      expect(statusOf(code)).toBeGreaterThanOrEqual(400);
      expect(userMessageOf(code).length).toBeGreaterThan(0);
    }
  });

  it('状态码映射正确', () => {
    expect(statusOf('not_found')).toBe(404);
    expect(statusOf('no_reader')).toBe(401);
    expect(statusOf('validation_error')).toBe(422);
    expect(statusOf('rate_limited')).toBe(429);
    expect(statusOf('internal_error')).toBe(500);
  });

  it('AppError 携带 code 与 status，5xx 不暴露', () => {
    const e = new AppError('internal_error', 'db down');
    expect(e.code).toBe('internal_error');
    expect(e.status).toBe(500);
    expect(e.expose).toBe(false);

    const v = new AppError('validation_error', 'bad input');
    expect(v.expose).toBe(true);
  });

  it('未知异常收敛为 internal_error', () => {
    expect(toAppError(new Error('x')).code).toBe('internal_error');
    expect(toAppError('string').code).toBe('internal_error');
    const appErr = new AppError('not_found');
    expect(toAppError(appErr)).toBe(appErr);
  });
});

describe('统一响应', () => {
  it('ok 包成 {ok:true,data}', async () => {
    const res = ok({ a: 1 });
    expect(await res.json()).toEqual({ ok: true, data: { a: 1 } });
  });

  it('fail 用错误码时状态码与用户文案自动映射', async () => {
    const res = fail('not_found');
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe('not_found');
    expect(body.error.message).toBe(userMessageOf('not_found'));
  });

  it('fail 兼容自定义消息', async () => {
    const res = fail('自定义错误', 400, 'bad_request');
    expect(res.status).toBe(400);
    expect((await res.json()).error.message).toBe('自定义错误');
  });

  it('fromZod 返回 422 且带 details', async () => {
    const parsed = z.object({ a: z.number() }).safeParse({ a: 'x' });
    const res = fromZod(parsed.error!);
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error.code).toBe('validation_error');
    expect(body.error.details).toBeTruthy();
  });
});

describe('guard 全局兜底', () => {
  beforeEach(() => {
    resetLogBuffer();
    process.env.LOG_LEVEL = 'silent';
  });

  it('正常返回时附带 x-request-id', async () => {
    const res = await guard(async () => ok({ fine: true }));
    expect(res.headers.get('x-request-id')).toMatch(/^req_/);
    expect(res.status).toBe(200);
  });

  it('AppError 转为对应状态码', async () => {
    const res = await guard(async () => {
      throw new AppError('not_found', '书不存在');
    });
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error.code).toBe('not_found');
    expect(body.error.message).toBe('书不存在');
  });

  it('未知异常返回 500 且不泄露堆栈', async () => {
    const res = await guard(async () => {
      throw new Error('internal detail: secret path /root/x');
    });
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error.code).toBe('internal_error');
    // 用户看不到内部细节
    expect(body.error.message).not.toContain('/root/x');
    expect(JSON.stringify(body)).not.toContain('stack');
  });

  it('响应头始终有 requestId，便于日志串联', async () => {
    const res = await guard(async () => {
      throw new Error('boom');
    });
    expect(res.headers.get('x-request-id')).toMatch(/^req_/);
  });
});
