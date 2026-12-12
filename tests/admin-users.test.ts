import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let svc: typeof import('../src/modules/auth/service');
let repo: typeof import('../src/modules/auth/repository');
let listRoute: { GET: Function };
let itemRoute: { PATCH: Function };

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-auser-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  vi.resetModules();
  db = await import('../src/lib/db');
  for (const f of ['001_init.sql', '002_audit_log.sql', '003_auth.sql']) {
    db.execScript(fs.readFileSync(`src/lib/db/migrations/${f}`, 'utf8'));
  }
  svc = await import('../src/modules/auth/service');
  repo = await import('../src/modules/auth/repository');
  listRoute = await import('../src/app/api/v1/admin/users/route');
  itemRoute = await import('../src/app/api/v1/admin/users/[id]/route');
});

function admin() {
  const { user, token } = svc.register({ username: 'root2', password: 'abc12345' });
  repo.setUserRole(user.id, 'admin');
  return { id: user.id, token };
}

const req = (method: string, body?: unknown, token?: string) =>
  new Request('http://localhost/api/v1/admin/users', {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { 'x-session-token': token } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {})
  });

const params = (id: string) => ({ params: Promise.resolve({ id }) });

describe('用户管理 API', () => {
  it('普通用户 403', async () => {
    const { token } = svc.register({ username: 'plain5', password: 'abc12345' });
    expect((await listRoute.GET(req('GET', undefined, token))).status).toBe(403);
  });

  it('admin 可列用户，含绑定读者数', async () => {
    const { token } = admin();
    const res = await listRoute.GET(req('GET', undefined, token));
    const items = (await res.json()).data;
    expect(items.length).toBeGreaterThan(0);
    expect(items[0]).toHaveProperty('boundReaders');
  });

  it('改角色生效', async () => {
    const { token } = admin();
    const target = svc.register({ username: 'promote1', password: 'abc12345' });
    const res = await itemRoute.PATCH(req('PATCH', { role: 'editor' }, token), params(target.user.id));
    expect((await res.json()).data.role).toBe('editor');
    expect(repo.findUserById(target.user.id)!.role).toBe('editor');
  });

  it('封禁踢掉会话', async () => {
    const { token } = admin();
    const target = svc.register({ username: 'banned1', password: 'abc12345' });
    expect(svc.sessionUser(target.token)).not.toBeNull();

    await itemRoute.PATCH(req('PATCH', { status: 'banned' }, token), params(target.user.id));
    expect(svc.sessionUser(target.token)).toBeNull();
    expect(() => svc.login({ username: 'banned1', password: 'abc12345' })).toThrow(/封禁/);
  });

  it('不能改自己的角色（防自锁）', async () => {
    const { id, token } = admin();
    const res = await itemRoute.PATCH(req('PATCH', { role: 'user' }, token), params(id));
    expect(res.status).toBe(403);
    expect(repo.findUserById(id)!.role).toBe('admin');
  });

  it('不能封禁自己', async () => {
    const { id, token } = admin();
    const res = await itemRoute.PATCH(req('PATCH', { status: 'banned' }, token), params(id));
    expect(res.status).toBe(403);
    expect(repo.findUserById(id)!.status).toBe('active');
  });

  it('非法角色 422', async () => {
    const { token } = admin();
    const target = svc.register({ username: 'xuser1', password: 'abc12345' });
    expect((await itemRoute.PATCH(req('PATCH', { role: 'god' }, token), params(target.user.id))).status).toBe(422);
  });

  it('不存在的用户 404', async () => {
    const { token } = admin();
    expect((await itemRoute.PATCH(req('PATCH', { role: 'user' }, token), params('nope'))).status).toBe(404);
  });

  it('操作落审计', async () => {
    const { token } = admin();
    const target = svc.register({ username: 'audit1', password: 'abc12345' });
    await itemRoute.PATCH(req('PATCH', { role: 'editor' }, token), params(target.user.id));
    const row = db.queryOne<{ n: number }>(
      "SELECT COUNT(*) AS n FROM audit_log WHERE target_type='user' AND target_id=?",
      [target.user.id]
    );
    expect(row!.n).toBeGreaterThan(0);
  });
});
