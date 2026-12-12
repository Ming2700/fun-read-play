import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryCache } from '../src/lib/cache';
import { runner, registerTask } from '../src/lib/tasks';
import { t, messages, DEFAULT_LOCALE } from '../src/lib/i18n';
import { notifier } from '../src/lib/notify';

describe('缓存抽象', () => {
  it('set/get 命中，未命中返回 undefined', () => {
    const c = new MemoryCache();
    c.set('a', 1);
    expect(c.get('a')).toBe(1);
    expect(c.get('nope')).toBeUndefined();
  });

  it('TTL 过期后失效', async () => {
    const c = new MemoryCache();
    c.set('k', 'v', 10);
    await new Promise((r) => setTimeout(r, 20));
    expect(c.get('k')).toBeUndefined();
  });

  it('del 与 delByPrefix 生效', () => {
    const c = new MemoryCache();
    c.set('book:1', 1);
    c.set('book:2', 2);
    c.set('other', 3);
    c.delByPrefix('book:');
    expect(c.get('book:1')).toBeUndefined();
    expect(c.get('other')).toBe(3);
    c.del('other');
    expect(c.get('other')).toBeUndefined();
  });

  it('统计命中与未命中', () => {
    const c = new MemoryCache();
    c.set('x', 1);
    c.get('x');
    c.get('y');
    expect(c.stats()).toMatchObject({ hits: 1, misses: 1 });
  });
});

describe('任务抽象', () => {
  it('未注册任务返回失败', async () => {
    const r = await runner.run('cache.warm');
    expect(r.ok).toBe(false);
    expect(r.error).toContain('未注册');
  });

  it('注册后可执行并返回耗时', async () => {
    registerTask('content.verify', async () => ({ checked: 2 }));
    const r = await runner.run('content.verify');
    expect(r.ok).toBe(true);
    expect(r.detail).toEqual({ checked: 2 });
    expect(r.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('任务抛错被捕获为失败结果', async () => {
    registerTask('cache.warm', async () => {
      throw new Error('boom');
    });
    const r = await runner.run('cache.warm');
    expect(r.ok).toBe(false);
    expect(r.error).toBe('boom');
  });
});

describe('国际化', () => {
  it('默认中文文案', () => {
    expect(t('nav.home')).toBe('首页');
    expect(DEFAULT_LOCALE).toBe('zh-CN');
  });

  it('未知 key 回退为 key 本身', () => {
    // @ts-expect-error 故意传非法 key
    expect(t('not.exists')).toBe('not.exists');
  });

  it('英文词典键集合与中文一致', () => {
    expect(Object.keys(messages('en')).sort()).toEqual(Object.keys(messages('zh-CN')).sort());
  });
});

describe('通知抽象', () => {
  beforeEach(() => {
    process.env.LOG_LEVEL = 'silent';
  });

  it('noop 实现返回 ok 且不抛错', async () => {
    const r = await notifier.send({
      channel: 'email',
      to: 'user@example.com',
      title: 't',
      body: 'b'
    });
    expect(r.ok).toBe(true);
  });
});
