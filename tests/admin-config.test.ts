import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let svc: typeof import('../src/modules/auth/service');
let repo: typeof import('../src/modules/auth/repository');
let GET: (req: Request) => Promise<Response>;

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-acfg-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  process.env.ADMIN_PASSWORD = 'super-secret-value';
  vi.resetModules();
  db = await import('../src/lib/db');
  for (const f of ['001_init.sql', '002_audit_log.sql', '003_auth.sql']) {
    db.execScript(fs.readFileSync(`src/lib/db/migrations/${f}`, 'utf8'));
  }
  svc = await import('../src/modules/auth/service');
  repo = await import('../src/modules/auth/repository');
  ({ GET } = await import('../src/app/api/v1/admin/config/route'));
});

const req = (token?: string) =>
  new Request('http://localhost/api/v1/admin/config', {
    headers: token ? { 'x-session-token': token } : {}
  });

function admin() {
  const { user, token } = svc.register({ username: 'root3', password: 'abc12345' });
  repo.setUserRole(user.id, 'admin');
  return token;
}

describe('配置视图', () => {
  it('无会话 401', async () => {
    expect((await GET(req())).status).toBe(401);
  });

  it('普通用户 403', async () => {
    const { token } = svc.register({ username: 'plain7', password: 'abc12345' });
    expect((await GET(req(token))).status).toBe(403);
  });

  it('admin 返回 flags/entries/limits', async () => {
    const res = await GET(req(admin()));
    expect(res.status).toBe(200);
    const d = (await res.json()).data;
    expect(d.flags).toBeTypeOf('object');
    expect(Array.isArray(d.entries)).toBe(true);
    expect(d.limits.sessionDays).toBeGreaterThan(0);
  });

  it('敏感值不出现在响应里', async () => {
    const res = await GET(req(admin()));
    const text = JSON.stringify(await res.json());
    expect(text).not.toContain('super-secret-value');
    const d = JSON.parse(text).data;
    const adminEntry = d.entries.find((e: { key: string }) => e.key === 'ADMIN_PASSWORD');
    expect(adminEntry).toMatchObject({ present: true, sensitive: true });
  });
});
