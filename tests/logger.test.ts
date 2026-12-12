import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  createLogger,
  logger,
  newRequestId,
  logBuffer,
  resetLogBuffer
} from '../src/lib/logger';

describe('结构化日志', () => {
  beforeEach(() => {
    resetLogBuffer();
    process.env.LOG_LEVEL = 'debug';
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('输出包含固定字段 ts/level/msg', () => {
    logger.info('hello');
    expect(logBuffer).toHaveLength(1);
    const e = logBuffer[0]!;
    expect(e.level).toBe('info');
    expect(e.msg).toBe('hello');
    expect(typeof e.ts).toBe('string');
    expect(new Date(e.ts as string).toString()).not.toBe('Invalid Date');
  });

  it('child 绑定 module 与 requestId', () => {
    const log = logger.child({ module: 'api', requestId: 'req_1' });
    log.info('handled');
    expect(logBuffer[0]).toMatchObject({ module: 'api', requestId: 'req_1', msg: 'handled' });
  });

  it('敏感键名整体脱敏', () => {
    logger.info('login', { password: 'hunter2', token: 'abc123', Authorization: 'Bearer x' });
    const e = logBuffer[0]!;
    expect(e.password).toBe('***');
    expect(e.token).toBe('***');
    expect(e.Authorization).toBe('***');
  });

  it('手机号按规则掩码（保留前3后2）', () => {
    logger.info('signup', { contact: '13812345678' });
    expect(logBuffer[0]!.contact).toBe('138****78');
  });

  it('嵌套对象里的敏感键也脱敏', () => {
    logger.info('nested', { payload: { user: { pwd: 'x', name: 'ok' } } });
    const payload = logBuffer[0]!.payload as { user: { pwd: string; name: string } };
    expect(payload.user.pwd).toBe('***');
    expect(payload.user.name).toBe('ok');
  });

  it('错误对象保留 name/message，生产不输出 stack', () => {
    const err = new Error('boom');
    logger.error('failed', { err });
    const e = logBuffer[0]!;
    const serialized = e.err as Record<string, unknown>;
    expect(serialized.name).toBe('Error');
    expect(serialized.message).toBe('boom');
    // 测试环境非 production，stack 应存在
    expect(serialized.stack).toBeTruthy();
  });

  it('级别过滤：LOG_LEVEL=warn 时不输出 info', () => {
    process.env.LOG_LEVEL = 'warn';
    const log = createLogger({ module: 't' });
    log.info('should drop');
    log.warn('should keep');
    expect(logBuffer).toHaveLength(1);
    expect(logBuffer[0]!.msg).toBe('should keep');
  });

  it('error 走 stderr（console.error）', () => {
    const spy = vi.spyOn(console, 'error');
    logger.error('to-stderr');
    expect(spy).toHaveBeenCalled();
  });

  it('输出是单行合法 JSON', () => {
    const spy = vi.spyOn(console, 'log');
    logger.info('json-check', { durationMs: 12 });
    const line = spy.mock.calls[0]![0] as string;
    expect(line).not.toContain('\n');
    const parsed = JSON.parse(line);
    expect(parsed.msg).toBe('json-check');
    expect(parsed.durationMs).toBe(12);
  });

  it('requestId 生成唯一且格式可读', () => {
    const a = newRequestId();
    const b = newRequestId();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^req_[a-z0-9]+_[a-z0-9]+$/);
  });

  it('缓冲上限 200 条', () => {
    const log = createLogger({ module: 'bulk' });
    for (let i = 0; i < 260; i++) log.info('x' + i);
    expect(logBuffer.length).toBeLessThanOrEqual(200);
  });

  it('键名含敏感词时整体替换（数组也不例外，保守优先）', () => {
    logger.info('list', { phones: ['13812345678', '13987654321'] });
    // 键名 phones 命中敏感词，整值替换比逐个掩码更安全
    expect(logBuffer[0]!.phones).toBe('***');
  });

  it('非敏感键的数组元素逐个掩码', () => {
    logger.info('list', { contacts: ['13812345678', '13987654321'] });
    expect(logBuffer[0]!.contacts).toEqual(['138****78', '139****21']);
  });
});
