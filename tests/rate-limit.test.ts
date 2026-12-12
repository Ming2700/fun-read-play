import { describe, it, expect, beforeEach, vi } from 'vitest';
import { check, reset, stats, clientIp } from '../src/lib/rate-limit';

beforeEach(() => {
  reset();
  process.env.RATE_LIMIT_ENABLED = 'on';
  process.env.RATE_LIMIT_WINDOW_MS = '1000';
  process.env.RATE_LIMIT_MAX = '3';
  process.env.RATE_LIMIT_WRITE_MAX = '2';
});

describe('限流', () => {
  it('窗口内允许到阈值，超出拒绝', () => {
    expect(check('k1', 'read').allowed).toBe(true);
    expect(check('k1', 'read').allowed).toBe(true);
    expect(check('k1', 'read').allowed).toBe(true);
    const fourth = check('k1', 'read');
    expect(fourth.allowed).toBe(false);
    expect(fourth.retryAfterMs).toBeGreaterThan(0);
  });

  it('读写不同阈值', () => {
    check('k2', 'write');
    check('k2', 'write');
    expect(check('k2', 'write').allowed).toBe(false);
    // 读的阈值是 3，不受写计数影响
    expect(check('k2', 'read').allowed).toBe(true);
  });

  it('不同 key 互不影响', () => {
    check('a', 'read'); check('a', 'read'); check('a', 'read');
    expect(check('a', 'read').allowed).toBe(false);
    expect(check('b', 'read').allowed).toBe(true);
  });

  it('窗口过后恢复', async () => {
    for (let i = 0; i < 3; i++) check('k3', 'read');
    expect(check('k3', 'read').allowed).toBe(false);
    await new Promise((r) => setTimeout(r, 1100));
    expect(check('k3', 'read').allowed).toBe(true);
  });

  it('remaining 正确递减', () => {
    expect(check('k4', 'read').remaining).toBe(2);
    expect(check('k4', 'read').remaining).toBe(1);
    expect(check('k4', 'read').remaining).toBe(0);
  });

  it('RATE_LIMIT_ENABLED=off 时全部放行', () => {
    process.env.RATE_LIMIT_ENABLED = 'off';
    for (let i = 0; i < 10; i++) expect(check('k5', 'read').allowed).toBe(true);
  });

  it('stats 反映桶数量', () => {
    check('x', 'read');
    check('y', 'read');
    expect(stats().buckets).toBe(2);
  });

  it('clientIp 优先取 X-Forwarded-For 第一段', () => {
    const req = new Request('http://x', {
      headers: { 'x-forwarded-for': '1.2.3.4, 5.6.7.8' }
    });
    expect(clientIp(req)).toBe('1.2.3.4');
  });

  it('clientIp 回退到 X-Real-IP', () => {
    const req = new Request('http://x', { headers: { 'x-real-ip': '9.9.9.9' } });
    expect(clientIp(req)).toBe('9.9.9.9');
  });
});
