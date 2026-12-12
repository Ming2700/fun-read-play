import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let svc: typeof import('../src/modules/auth/service');
let authRepo: typeof import('../src/modules/auth/repository');
let repo: typeof import('../src/modules/feedback/repository');
let api: { GET: Function; POST: Function };
let adminApi: { GET: Function };
let adminItem: { PATCH: Function };

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-fb-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  process.env.NEXT_PUBLIC_FEATURE_FLAGS = 'comments';
  vi.resetModules();
  db = await import('../src/lib/db');
  for (const f of ['001_init.sql', '002_audit_log.sql', '003_auth.sql', '009_feedback.sql']) {
    db.execScript(fs.readFileSync(`src/lib/db/migrations/${f}`, 'utf8'));
  }
  svc = await import('../src/modules/auth/service');
  authRepo = await import('../src/modules/auth/repository');
  repo = await import('../src/modules/feedback/repository');
  api = await import('../src/app/api/v1/feedback/route');
  adminApi = await import('../src/app/api/v1/admin/feedback/route');
  adminItem = await import('../src/app/api/v1/admin/feedback/[id]/route');
});

const R = 'r-fb-0001';
const post = (body: unknown, readerId: string | null = R) =>
  new Request('http://localhost/api/v1/feedback', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(readerId ? { 'x-reader-id': readerId } : {})
    },
    body: JSON.stringify(body)
  });

function adminToken() {
  const { user, token } = svc.register({ username: 'root9', password: 'abc12345' });
  authRepo.setUserRole(user.id, 'admin');
  return token;
}

describe('反馈', () => {
  it('提交成功并可查到自己的反馈', async () => {
    const res = await api.POST(post({ kind: 'bug', title: '翻页偶尔卡住', body: '在第三章点下一回会顿一下，大概 1 秒。' }));
    expect(res.status).toBe(200);

    const mine = await api.GET(
      new Request('http://localhost/api/v1/feedback', { headers: { 'x-reader-id': R } })
    );
    const items = (await mine.json()).data;
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe('翻页偶尔卡住');
    expect(items[0].status).toBe('open');
  });

  it('标题过短 422', async () => {
    expect((await api.POST(post({ title: '短', body: '内容内容内容内容内容' }))).status).toBe(422);
  });

  it('正文过短 422', async () => {
    expect((await api.POST(post({ title: '标题够长', body: '太短' }))).status).toBe(422);
  });

  it('非法 kind 422', async () => {
    expect((await api.POST(post({ kind: 'hack', title: '标题够长', body: '内容内容内容内容内容' }))).status).toBe(422);
  });

  it('跨读者互不可见', async () => {
    await api.POST(post({ title: '我的反馈', body: '内容内容内容内容内容' }));
    const other = await api.GET(
      new Request('http://localhost/api/v1/feedback', { headers: { 'x-reader-id': 'r-fb-other' } })
    );
    expect((await other.json()).data).toHaveLength(0);
  });

  it('缺身份 401', async () => {
    expect((await api.POST(post({ title: '标题够长', body: '内容内容内容内容内容' }, null))).status).toBe(401);
  });

  it('flag 关闭时 404', async () => {
    process.env.NEXT_PUBLIC_FEATURE_FLAGS = '';
    vi.resetModules();
    const fresh = await import('../src/app/api/v1/feedback/route');
    expect((await fresh.POST(post({ title: '标题够长', body: '内容内容内容内容内容' }))).status).toBe(404);
  });

  it('管理端可列表并按状态统计', async () => {
    // 直接用仓储造数据：前一个用例 resetModules 过，api 引用可能已过期
    repo.create({ readerId: R, title: '待处理', body: '内容内容内容内容内容' });
    const res = await adminApi.GET(
      new Request('http://localhost/api/v1/admin/feedback', {
        headers: { 'x-session-token': adminToken() }
      })
    );
    const d = (await res.json()).data;
    expect(d.items).toHaveLength(1);
    expect(d.counts.open).toBe(1);
  });

  it('管理端可改状态与回复', async () => {
    await api.POST(post({ title: '要回复的', body: '内容内容内容内容内容' }));
    const token = adminToken();
    const list = await adminApi.GET(
      new Request('http://localhost/api/v1/admin/feedback', { headers: { 'x-session-token': token } })
    );
    const id = (await list.json()).data.items[0].id;

    const res = await adminItem.PATCH(
      new Request(`http://localhost/api/v1/admin/feedback/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-session-token': token },
        body: JSON.stringify({ status: 'resolved', reply: '已修复，感谢反馈' })
      }),
      { params: Promise.resolve({ id: String(id) }) }
    );
    expect(res.status).toBe(200);
    const mine = (await (await api.GET(
      new Request('http://localhost/api/v1/feedback', { headers: { 'x-reader-id': R } })
    )).json()).data;
    expect(mine[0].status).toBe('resolved');
    expect(mine[0].reply).toBe('已修复，感谢反馈');
  });

  it('普通用户访问管理端 403', async () => {
    const { token } = svc.register({ username: 'plain11', password: 'abc12345' });
    const res = await adminApi.GET(
      new Request('http://localhost/api/v1/admin/feedback', { headers: { 'x-session-token': token } })
    );
    expect(res.status).toBe(403);
  });
});
