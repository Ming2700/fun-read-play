import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let svc: typeof import('../src/modules/auth/service');
let repo: typeof import('../src/modules/auth/repository');
let listRoute: { GET: Function; POST: Function };
let itemRoute: { PATCH: Function; DELETE: Function };

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-acont-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  vi.resetModules();
  db = await import('../src/lib/db');
  for (const f of ['001_init.sql', '002_audit_log.sql', '003_auth.sql', '006_announcements.sql']) {
    db.execScript(fs.readFileSync(`src/lib/db/migrations/${f}`, 'utf8'));
  }
  svc = await import('../src/modules/auth/service');
  repo = await import('../src/modules/auth/repository');
  listRoute = await import('../src/app/api/v1/admin/books/route');
  itemRoute = await import('../src/app/api/v1/admin/books/[id]/route');
});

function editor() {
  const { user, token } = svc.register({ username: 'ed2', password: 'abc12345' });
  repo.setUserRole(user.id, 'editor');
  return token;
}
function plain() {
  return svc.register({ username: 'plain4', password: 'abc12345' }).token;
}

const req = (method: string, body?: unknown, token?: string) =>
  new Request('http://localhost/api/v1/admin/books', {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { 'x-session-token': token } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {})
  });

const params = (id: string) => ({ params: Promise.resolve({ id }) });

describe('内容管理 API', () => {
  it('无权限 403', async () => {
    expect((await listRoute.GET(req('GET', undefined, plain()))).status).toBe(403);
  });

  it('editor 可列书', async () => {
    const res = await listRoute.GET(req('GET', undefined, editor()));
    expect(res.status).toBe(200);
    expect(Array.isArray((await res.json()).data)).toBe(true);
  });

  it('创建书籍后列表可见', async () => {
    const token = editor();
    const create = await listRoute.POST(
      req('POST', {
        id: 'newbook',
        title: '新书',
        author: '作者',
        source: {
          type: 'public_domain',
          origin: 'https://example.com',
          note: '公版',
          license: 'Public Domain',
          licenseNote: '作者逝世逾百年'
        }
      }, token)
    );
    expect((await create.json()).data.id).toBe('newbook');

    const list = await listRoute.GET(req('GET', undefined, token));
    const items = (await list.json()).data;
    expect(items.find((b: { id: string }) => b.id === 'newbook')).toMatchObject({
      title: '新书',
      license: 'Public Domain'
    });
  });

  it('重复 id 409', async () => {
    const token = editor();
    const body = {
      id: 'dup',
      title: 't',
      author: 'a',
      source: { type: 'public_domain', origin: 'x', note: 'n', license: 'PD', licenseNote: 'l' }
    };
    await listRoute.POST(req('POST', body, token));
    expect((await listRoute.POST(req('POST', body, token))).status).toBe(409);
  });

  it('非法 id 格式 422', async () => {
    const res = await listRoute.POST(
      req('POST', {
        id: '有中文',
        title: 't',
        author: 'a',
        source: { type: 'public_domain', origin: 'x', note: 'n', license: 'PD', licenseNote: 'l' }
      }, editor())
    );
    expect(res.status).toBe(422);
  });

  it('PATCH 更新元数据', async () => {
    const token = editor();
    await listRoute.POST(
      req('POST', {
        id: 'patchme',
        title: '旧',
        author: 'a',
        source: { type: 'public_domain', origin: 'x', note: 'n', license: 'PD', licenseNote: 'l' }
      }, token)
    );
    const res = await itemRoute.PATCH(req('PATCH', { title: '新' }, token), params('patchme'));
    expect((await res.json()).data.changed).toBe(1);
    const row = db.queryOne<{ title: string }>('SELECT title FROM books WHERE id = ?', ['patchme']);
    expect(row!.title).toBe('新');
  });

  it('DELETE 级联删章节', async () => {
    const token = editor();
    await listRoute.POST(
      req('POST', {
        id: 'delme',
        title: 't',
        author: 'a',
        source: { type: 'public_domain', origin: 'x', note: 'n', license: 'PD', licenseNote: 'l' }
      }, token)
    );
    db.exec("INSERT INTO chapters(book_id,idx,title,content,char_count) VALUES ('delme',1,'c','x',1)");

    const res = await itemRoute.DELETE(req('DELETE', undefined, token), params('delme'));
    expect((await res.json()).data.chapters).toBe(1);
    expect(db.queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM chapters WHERE book_id='delme'")!.n).toBe(0);
  });

  it('PATCH 不存在的书 404', async () => {
    const res = await itemRoute.PATCH(req('PATCH', { title: 'x' }, editor()), params('nope'));
    expect(res.status).toBe(404);
  });

  it('写操作落审计', async () => {
    const token = editor();
    await listRoute.POST(
      req('POST', {
        id: 'auditme',
        title: 't',
        author: 'a',
        source: { type: 'public_domain', origin: 'x', note: 'n', license: 'PD', licenseNote: 'l' }
      }, token)
    );
    const row = db.queryOne<{ n: number }>(
      "SELECT COUNT(*) AS n FROM audit_log WHERE target_type='book' AND target_id='auditme'"
    );
    expect(row!.n).toBeGreaterThan(0);
  });
});
