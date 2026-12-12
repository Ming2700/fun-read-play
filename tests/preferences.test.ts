import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let repo: typeof import('../src/modules/preferences/repository');
let route: { GET: Function; PUT: Function };

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-pref-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  vi.resetModules();
  db = await import('../src/lib/db');
  for (const f of ['001_init.sql', '002_audit_log.sql', '003_auth.sql', '007_preferences.sql']) {
    db.execScript(fs.readFileSync(`src/lib/db/migrations/${f}`, 'utf8'));
  }
  repo = await import('../src/modules/preferences/repository');
  route = await import('../src/app/api/v1/preferences/route');
});

const R = 'r-pref-0001';
const req = (method: string, body?: unknown, readerId: string | null = R) =>
  new Request('http://localhost/api/v1/preferences', {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(readerId ? { 'x-reader-id': readerId } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });

describe('偏好仓储', () => {
  it('写入后读取一致', () => {
    repo.setPreference(R, 'theme', 'dark');
    expect(repo.listPreferences(R).theme).toBe('dark');
  });

  it('同键覆盖更新', () => {
    repo.setPreference(R, 'theme', 'dark');
    repo.setPreference(R, 'theme', 'sepia');
    expect(repo.listPreferences(R).theme).toBe('sepia');
  });

  it('未知键被拒绝', () => {
    expect(() => repo.setPreference(R, 'hacker' as never, 'x')).toThrow(/不支持/);
  });

  it('批量写入只处理白名单键', () => {
    const n = repo.setPreferences(R, { theme: 'light', fontSize: '20', evil: 'x' } as never);
    expect(n).toBe(2);
    expect(repo.listPreferences(R)).toEqual({ theme: 'light', fontSize: '20' });
  });

  it('跨读者隔离', () => {
    repo.setPreference(R, 'theme', 'dark');
    expect(repo.listPreferences('r-other')).toEqual({});
  });
});

describe('偏好 API', () => {
  it('GET 返回偏好与允许键', async () => {
    repo.setPreference(R, 'fontSize', '22');
    const res = await route.GET(req('GET'));
    const body = await res.json();
    expect(body.data.preferences.fontSize).toBe('22');
    expect(body.data.allowed).toContain('theme');
  });

  it('PUT 写入并返回最新值', async () => {
    const res = await route.PUT(req('PUT', { theme: 'sepia', fontSize: 18 }));
    const body = await res.json();
    expect(body.data.changed).toBe(2);
    expect(body.data.preferences.theme).toBe('sepia');
    expect(body.data.preferences.fontSize).toBe('18');
  });

  it('非法主题 422', async () => {
    const res = await route.PUT(req('PUT', { theme: 'rainbow' }));
    expect(res.status).toBe(422);
  });

  it('字号越界 422', async () => {
    expect((await route.PUT(req('PUT', { fontSize: 40 }))).status).toBe(422);
    expect((await route.PUT(req('PUT', { fontSize: 8 }))).status).toBe(422);
  });

  it('未知字段被 strict 拒绝', async () => {
    const res = await route.PUT(req('PUT', { hacker: 'x' }));
    expect(res.status).toBe(422);
  });

  it('缺身份 401', async () => {
    expect((await route.GET(req('GET', undefined, null))).status).toBe(401);
  });
});
