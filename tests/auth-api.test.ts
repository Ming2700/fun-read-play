import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let register: (req: Request) => Promise<Response>;
let login: (req: Request) => Promise<Response>;
let logout: (req: Request) => Promise<Response>;
let me: (req: Request) => Promise<Response>;
let bind: (req: Request) => Promise<Response>;

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-authapi-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  vi.resetModules();
  const db = await import('../src/lib/db');
  db.execScript(fs.readFileSync('src/lib/db/migrations/001_init.sql', 'utf8'));
  db.execScript(fs.readFileSync('src/lib/db/migrations/002_audit_log.sql', 'utf8'));
  db.execScript(fs.readFileSync('src/lib/db/migrations/003_auth.sql', 'utf8'));

  ({ POST: register } = await import('../src/app/api/v1/auth/register/route'));
  ({ POST: login } = await import('../src/app/api/v1/auth/login/route'));
  ({ POST: logout } = await import('../src/app/api/v1/auth/logout/route'));
  ({ GET: me } = await import('../src/app/api/v1/auth/me/route'));
  ({ POST: bind } = await import('../src/app/api/v1/auth/bind/route'));
});

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('http://localhost/api/v1/auth/x', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body)
  });

describe('POST /auth/register', () => {
  it('成功返回用户与 token', async () => {
    const res = await register(post({ username: 'alice', password: 'abc12345' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.user.username).toBe('alice');
    expect(body.data.token).toHaveLength(64);
  });

  it('重复用户名 409', async () => {
    await register(post({ username: 'bob', password: 'abc12345' }));
    const res = await register(post({ username: 'bob', password: 'abc12345' }));
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error.code).toBe('conflict');
  });

  it('弱密码 422', async () => {
    const res = await register(post({ username: 'carol', password: 'short' }));
    expect(res.status).toBe(422);
  });

  it('缺字段 422', async () => {
    const res = await register(post({ username: 'dave' }));
    expect(res.status).toBe(422);
  });
});

describe('POST /auth/login', () => {
  beforeEach(async () => {
    await register(post({ username: 'erin', password: 'abc12345' }));
  });

  it('正确凭据返回 token', async () => {
    const res = await login(post({ username: 'erin', password: 'abc12345' }));
    expect(res.status).toBe(200);
    expect((await res.json()).data.token).toHaveLength(64);
  });

  it('错误密码 401', async () => {
    const res = await login(post({ username: 'erin', password: 'wrong123' }));
    expect(res.status).toBe(401);
  });

  it('连续失败触发限流 429', async () => {
    for (let i = 0; i < 5; i++) {
      await login(post({ username: 'erin', password: 'wrong123' }));
    }
    const res = await login(post({ username: 'erin', password: 'abc12345' }));
    expect(res.status).toBe(429);
    expect((await res.json()).error.code).toBe('rate_limited');
  });
});

describe('GET /auth/me', () => {
  it('带 token 返回用户', async () => {
    const reg = await register(post({ username: 'frank', password: 'abc12345' }));
    const { token } = (await reg.json()).data;
    const res = await me(
      new Request('http://localhost/api/v1/auth/me', {
        headers: { 'x-session-token': token, 'x-reader-id': 'r-api-0001' }
      })
    );
    const body = await res.json();
    expect(body.data.user.username).toBe('frank');
    expect(body.data.readerId).toBe('r-api-0001');
    expect(body.data.bound).toBe(false);
  });

  it('无 token 返回 user=null', async () => {
    const res = await me(new Request('http://localhost/api/v1/auth/me'));
    expect((await res.json()).data.user).toBeNull();
  });
});

describe('POST /auth/bind', () => {
  it('登录后绑定匿名 reader，me 反映 bound=true', async () => {
    const reg = await register(post({ username: 'gina', password: 'abc12345' }));
    const { token } = (await reg.json()).data;

    const b = await bind(
      post({}, { 'x-session-token': token, 'x-reader-id': 'r-api-0002' })
    );
    expect((await b.json()).data.bound).toBe(true);

    const m = await me(
      new Request('http://localhost/api/v1/auth/me', {
        headers: { 'x-session-token': token, 'x-reader-id': 'r-api-0002' }
      })
    );
    expect((await m.json()).data.bound).toBe(true);
  });

  it('未登录绑定返回 401', async () => {
    const res = await bind(post({}, { 'x-reader-id': 'r-api-0003' }));
    expect(res.status).toBe(401);
  });
});

describe('POST /auth/logout', () => {
  it('登出后 token 失效', async () => {
    const reg = await register(post({ username: 'hank', password: 'abc12345' }));
    const { token } = (await reg.json()).data;

    const out = await logout(post({}, { 'x-session-token': token }));
    expect((await out.json()).data.ok).toBe(true);

    const m = await me(
      new Request('http://localhost/api/v1/auth/me', { headers: { 'x-session-token': token } })
    );
    expect((await m.json()).data.user).toBeNull();
  });
});
