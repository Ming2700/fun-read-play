import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let svc: typeof import('../src/modules/auth/service');
let repo: typeof import('../src/modules/auth/repository');
let adminAudit: (req: Request) => Promise<Response>;

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-rbac-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  vi.resetModules();
  db = await import('../src/lib/db');
  for (const f of ['001_init.sql', '002_audit_log.sql', '003_auth.sql']) {
    db.execScript(fs.readFileSync(`src/lib/db/migrations/${f}`, 'utf8'));
  }
  svc = await import('../src/modules/auth/service');
  repo = await import('../src/modules/auth/repository');
  ({ GET: adminAudit } = await import('../src/app/api/v1/admin/audit/route'));
});

function req(token?: string) {
  return new Request('http://localhost/api/v1/admin/audit', {
    headers: token ? { 'x-session-token': token } : {}
  });
}

describe('RBAC 权限校验', () => {
  it('无会话访问审计接口返回 401', async () => {
    const res = await adminAudit(req());
    expect(res.status).toBe(401);
  });

  it('普通用户访问审计接口返回 403', async () => {
    const { token } = svc.register({ username: 'plain', password: 'abc12345' });
    const res = await adminAudit(req(token));
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error.code).toBe('forbidden');
  });

  it('editor 也读不了审计（需要 admin）', async () => {
    const { user, token } = svc.register({ username: 'editor1', password: 'abc12345' });
    repo.setUserRole(user.id, 'editor');
    const res = await adminAudit(req(token));
    expect(res.status).toBe(403);
  });

  it('admin 可查询审计日志', async () => {
    const { user, token } = svc.register({ username: 'root', password: 'abc12345' });
    repo.setUserRole(user.id, 'admin');

    const res = await adminAudit(req(token));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.data.items)).toBe(true);
    // 注册本身会写一条审计
    expect(body.data.items.length).toBeGreaterThan(0);
  });

  it('被降权后立即失效（每次请求都查库）', async () => {
    const { user, token } = svc.register({ username: 'temp', password: 'abc12345' });
    repo.setUserRole(user.id, 'admin');
    expect((await adminAudit(req(token))).status).toBe(200);

    repo.setUserRole(user.id, 'user');
    expect((await adminAudit(req(token))).status).toBe(403);
  });

  it('封禁用户的会话立即失效', async () => {
    const { user, token } = svc.register({ username: 'banned', password: 'abc12345' });
    repo.setUserRole(user.id, 'admin');
    repo.setUserStatus(user.id, 'banned');
    const res = await adminAudit(req(token));
    expect(res.status).toBe(401);
  });
});
