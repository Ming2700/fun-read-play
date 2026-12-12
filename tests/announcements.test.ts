import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let repo: typeof import('../src/modules/announcements/repository');
let svc: typeof import('../src/modules/auth/service');
let authRepo: typeof import('../src/modules/auth/repository');
let route: { GET: Function; POST: Function };

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-ann-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  vi.resetModules();
  db = await import('../src/lib/db');
  for (const f of ['001_init.sql', '002_audit_log.sql', '003_auth.sql', '006_announcements.sql']) {
    db.execScript(fs.readFileSync(`src/lib/db/migrations/${f}`, 'utf8'));
  }
  repo = await import('../src/modules/announcements/repository');
  svc = await import('../src/modules/auth/service');
  authRepo = await import('../src/modules/auth/repository');
  route = await import('../src/app/api/v1/announcements/route');
});

function makeEditor() {
  const { user, token } = svc.register({ username: 'editor1', password: 'abc12345' });
  authRepo.setUserRole(user.id, 'editor');
  return token;
}

describe('公告仓储', () => {
  it('创建后前台可见，含置顶与发布时间', () => {
    const id = repo.create({ title: '开站公告', body: '欢迎' });
    const list = repo.listPublished();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id, title: '开站公告', pinned: false, status: 'published' });
    expect(list[0]!.publishedAt).toBeTruthy();
  });

  it('草稿不出现在前台列表，管理端可见', () => {
    repo.create({ title: '草稿', body: 'x', publish: false });
    expect(repo.listPublished()).toHaveLength(0);
    expect(repo.listAll()).toHaveLength(1);
    expect(repo.listAll()[0]!.status).toBe('draft');
  });

  it('置顶优先排序', () => {
    repo.create({ title: '普通 1', body: 'a' });
    repo.create({ title: '置顶', body: 'b', pinned: true });
    repo.create({ title: '普通 2', body: 'c' });
    const list = repo.listPublished();
    expect(list[0]!.title).toBe('置顶');
  });

  it('更新与删除', () => {
    const id = repo.create({ title: '旧标题', body: 'x' });
    expect(repo.update(id, { title: '新标题', pinned: true })).toBe(true);
    expect(repo.getById(id)!.title).toBe('新标题');
    expect(repo.getById(id)!.pinned).toBe(true);
    expect(repo.remove(id)).toBe(true);
    expect(repo.getById(id)).toBeNull();
  });

  it('草稿发布后补 published_at', () => {
    const id = repo.create({ title: 'd', body: 'x', publish: false });
    expect(repo.getById(id)!.publishedAt).toBeNull();
    repo.update(id, { status: 'published' });
    expect(repo.getById(id)!.publishedAt).toBeTruthy();
  });
});

describe('公告 API', () => {
  it('GET 返回已发布列表（匿名可读）', async () => {
    repo.create({ title: '公开', body: 'x' });
    const res = await route.GET(new Request('http://localhost/api/v1/announcements'));
    expect((await res.json()).data).toHaveLength(1);
  });

  it('GET ?all=1 未登录 401', async () => {
    const res = await route.GET(new Request('http://localhost/api/v1/announcements?all=1'));
    expect(res.status).toBe(401);
  });

  it('GET ?all=1 普通用户 403', async () => {
    const { token } = svc.register({ username: 'plain1', password: 'abc12345' });
    const res = await route.GET(
      new Request('http://localhost/api/v1/announcements?all=1', {
        headers: { 'x-session-token': token }
      })
    );
    expect(res.status).toBe(403);
  });

  it('POST 无权限 403', async () => {
    const { token } = svc.register({ username: 'plain2', password: 'abc12345' });
    const res = await route.POST(
      new Request('http://localhost/api/v1/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-session-token': token },
        body: JSON.stringify({ title: 't', body: 'b' })
      })
    );
    expect(res.status).toBe(403);
  });

  it('editor 可发布并写审计', async () => {
    const token = makeEditor();
    const res = await route.POST(
      new Request('http://localhost/api/v1/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-session-token': token },
        body: JSON.stringify({ title: '编辑器发布', body: '内容' })
      })
    );
    expect(res.status).toBe(200);
    const id = (await res.json()).data.id;
    expect(repo.getById(id)!.title).toBe('编辑器发布');

    const auditRow = db.queryOne<{ n: number }>(
      "SELECT COUNT(*) AS n FROM audit_log WHERE target_type='announcement'"
    );
    expect(auditRow!.n).toBeGreaterThan(0);
  });

  it('空标题 422', async () => {
    const token = makeEditor();
    const res = await route.POST(
      new Request('http://localhost/api/v1/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-session-token': token },
        body: JSON.stringify({ title: '', body: 'x' })
      })
    );
    expect(res.status).toBe(422);
  });
});

describe('公告管理 API（PATCH/DELETE）', () => {
  it('PATCH 改标题与置顶', async () => {
    const token = makeEditor();
    const id = repo.create({ title: '待改', body: 'x' });
    const item = await import('../src/app/api/v1/admin/announcements/[id]/route');
    const res = await item.PATCH(
      new Request('http://localhost/api/v1/admin/announcements/' + id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-session-token': token },
        body: JSON.stringify({ title: '改后', pinned: true })
      }),
      { params: Promise.resolve({ id: String(id) }) }
    );
    expect(res.status).toBe(200);
    expect(repo.getById(id)!.title).toBe('改后');
    expect(repo.getById(id)!.pinned).toBe(true);
  });

  it('PATCH 转草稿后前台不可见', async () => {
    const token = makeEditor();
    const id = repo.create({ title: '转草稿', body: 'x' });
    const item = await import('../src/app/api/v1/admin/announcements/[id]/route');
    await item.PATCH(
      new Request('http://localhost/api/v1/admin/announcements/' + id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-session-token': token },
        body: JSON.stringify({ status: 'draft' })
      }),
      { params: Promise.resolve({ id: String(id) }) }
    );
    expect(repo.listPublished()).toHaveLength(0);
  });

  it('DELETE 删除公告', async () => {
    const token = makeEditor();
    const id = repo.create({ title: '待删', body: 'x' });
    const item = await import('../src/app/api/v1/admin/announcements/[id]/route');
    const res = await item.DELETE(
      new Request('http://localhost/api/v1/admin/announcements/' + id, {
        method: 'DELETE',
        headers: { 'x-session-token': token }
      }),
      { params: Promise.resolve({ id: String(id) }) }
    );
    expect(res.status).toBe(200);
    expect(repo.getById(id)).toBeNull();
  });

  it('普通用户 PATCH 403', async () => {
    const { token } = svc.register({ username: 'plain6', password: 'abc12345' });
    const id = repo.create({ title: 'x', body: 'y' });
    const item = await import('../src/app/api/v1/admin/announcements/[id]/route');
    const res = await item.PATCH(
      new Request('http://localhost/api/v1/admin/announcements/' + id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-session-token': token },
        body: JSON.stringify({ title: 'hack' })
      }),
      { params: Promise.resolve({ id: String(id) }) }
    );
    expect(res.status).toBe(403);
  });
});
