import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockQueryOne = vi.fn();

vi.mock('../src/lib/db', () => ({
  queryOne: (...args: unknown[]) => mockQueryOne(...args),
  query: vi.fn(),
  exec: vi.fn(),
  execScript: vi.fn(),
  transaction: vi.fn()
}));

import { GET } from '../src/app/api/v1/health/route';

function req(query = '') {
  return new Request('http://localhost/api/v1/health' + query);
}

describe('健康检查', () => {
  beforeEach(() => {
    mockQueryOne.mockReset();
    process.env.LOG_LEVEL = 'silent';
  });

  it('liveness 不查库，返回 status/version/uptime', async () => {
    const res = await GET(req());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.status).toBe('ok');
    expect(typeof body.data.version).toBe('string');
    expect(body.data.uptimeSec).toBeGreaterThanOrEqual(0);
    expect(mockQueryOne).not.toHaveBeenCalled();
  });

  it('liveness 带 requestId', async () => {
    const res = await GET(req());
    const body = await res.json();
    expect(body.data.requestId).toMatch(/^req_/);
  });

  it('deep 探针查库成功时返回 db.latencyMs', async () => {
    mockQueryOne.mockReturnValue({ n: 1 });
    const res = await GET(req('?deep=1'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.checks.db.ok).toBe(true);
    expect(body.data.checks.db.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('deep 探针数据库失败时返回 503', async () => {
    mockQueryOne.mockImplementation(() => {
      throw new Error('SQLITE_CANTOPEN');
    });
    const res = await GET(req('?deep=1'));
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe('db_unavailable');
    expect(res.headers.get('x-request-id')).toMatch(/^req_/);
  });
});
