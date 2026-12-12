import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let reg: typeof import('../src/lib/metrics/registry');

beforeEach(async () => {
  vi.resetModules();
  process.env.LOG_LEVEL = 'silent';
  reg = await import('../src/lib/metrics/registry');
});

describe('指标注册表', () => {
  it('counter 累加并输出 HELP/TYPE', () => {
    reg.defineCounter('t_counter', 'test counter', ['a']);
    reg.inc('t_counter', { a: 'x' });
    reg.inc('t_counter', { a: 'x' });
    const out = reg.render();
    expect(out).toContain('# HELP t_counter test counter');
    expect(out).toContain('# TYPE t_counter counter');
    expect(out).toMatch(/t_counter\{a="x"\} 2/);
  });

  it('gauge 覆盖而非累加', () => {
    reg.defineGauge('t_gauge', 'test gauge');
    reg.set('t_gauge', 5);
    reg.set('t_gauge', 9);
    expect(reg.render()).toMatch(/t_gauge 9/);
  });

  it('histogram 输出 bucket/sum/count', () => {
    reg.defineHistogram('t_hist', 'test hist', ['route']);
    reg.observe('t_hist', 7, { route: '/x' });
    reg.observe('t_hist', 120, { route: '/x' });
    const out = reg.render();
    expect(out).toContain('# TYPE t_hist histogram');
    expect(out).toContain('t_hist_bucket{route="/x",le="10"} 1');
    expect(out).toContain('t_hist_bucket{route="/x",le="250"} 2');
    expect(out).toContain('t_hist_bucket{route="/x",le="+Inf"} 2');
    expect(out).toContain('t_hist_count{route="/x"} 2');
    expect(out).toMatch(/t_hist_sum\{route="\/x"\} 127/);
  });

  it('未定义的指标调用被忽略（不抛错）', () => {
    expect(() => reg.inc('nope')).not.toThrow();
    expect(() => reg.observe('nope', 1)).not.toThrow();
  });

  it('reset 清空数据但保留定义', () => {
    reg.defineCounter('t_reset', 'x');
    reg.inc('t_reset');
    expect(reg.render()).toContain('t_reset 1');
    reg.resetMetrics();
    expect(reg.render()).not.toContain('t_reset 1');
  });

  it('输出格式符合 Prometheus 文本规范（无非法字符）', () => {
    reg.defineCounter('t_fmt', 'x', ['a']);
    reg.inc('t_fmt', { a: 'v' });
    for (const line of reg.render().split('\n')) {
      if (!line || line.startsWith('#')) continue;
      expect(line).toMatch(/^[a-zA-Z_:][a-zA-Z0-9_:]*(\{[^}]*\})? -?[\d.]+$/);
    }
  });
});

describe('metrics 端点', () => {
  it('无 token 配置时可直接访问', async () => {
    delete process.env.METRICS_TOKEN;
    vi.resetModules();
    const { GET } = await import('../src/app/api/metrics/route');
    const res = await GET(new Request('http://localhost/api/metrics'));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/plain');
  });

  it('配置 token 后无 token 请求 403', async () => {
    process.env.METRICS_TOKEN = 'secret-token';
    vi.resetModules();
    const { GET } = await import('../src/app/api/metrics/route');
    const res = await GET(new Request('http://localhost/api/metrics'));
    expect(res.status).toBe(403);
  });

  it('带正确 token 可访问（query 与 header 两种）', async () => {
    process.env.METRICS_TOKEN = 'secret-token';
    vi.resetModules();
    const { GET } = await import('../src/app/api/metrics/route');

    const a = await GET(new Request('http://localhost/api/metrics?token=secret-token'));
    expect(a.status).toBe(200);

    const b = await GET(
      new Request('http://localhost/api/metrics', {
        headers: { authorization: 'Bearer secret-token' }
      })
    );
    expect(b.status).toBe(200);
  });
});
