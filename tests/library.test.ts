import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let fav: { GET: Function; POST: Function; DELETE: Function };
let bm: { GET: Function; POST: Function; DELETE: Function };

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-lib-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  vi.resetModules();
  db = await import('../src/lib/db');
  for (const f of ['001_init.sql', '002_audit_log.sql', '003_auth.sql', '004_bookmarks.sql']) {
    db.execScript(fs.readFileSync(`src/lib/db/migrations/${f}`, 'utf8'));
  }
  db.exec(
    `INSERT INTO books(id,title,author,dynasty,description,source_json,chapter_count,char_count)
     VALUES ('xiyouji','西游记','吴承恩','明','','{}',100,723527)`
  );
  db.exec(
    `INSERT INTO chapters(book_id,idx,title,content,char_count) VALUES ('xiyouji',1,'第一回','正文',2)`
  );
  fav = await import('../src/app/api/v1/favorites/route');
  bm = await import('../src/app/api/v1/bookmarks/route');
});

const R = 'r-lib-0001';
const req = (method: string, path: string, body?: unknown, readerId: string | null = R) =>
  new Request(`http://localhost${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(readerId ? { 'x-reader-id': readerId } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });

describe('收藏', () => {
  it('添加后列表可见，含书名', async () => {
    const add = await fav.POST(req('POST', '/api/v1/favorites', { bookId: 'xiyouji' }));
    expect((await add.json()).data.added).toBe(true);

    const list = await fav.GET(req('GET', '/api/v1/favorites'));
    const items = (await list.json()).data;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ bookId: 'xiyouji', bookTitle: '西游记', author: '吴承恩' });
  });

  it('重复添加幂等（返回 false）', async () => {
    await fav.POST(req('POST', '/api/v1/favorites', { bookId: 'xiyouji' }));
    const again = await fav.POST(req('POST', '/api/v1/favorites', { bookId: 'xiyouji' }));
    expect((await again.json()).data.added).toBe(false);
  });

  it('删除后列表为空', async () => {
    await fav.POST(req('POST', '/api/v1/favorites', { bookId: 'xiyouji' }));
    const del = await fav.DELETE(req('DELETE', '/api/v1/favorites?bookId=xiyouji'));
    expect((await del.json()).data.removed).toBe(true);
    const list = await fav.GET(req('GET', '/api/v1/favorites'));
    expect((await list.json()).data).toHaveLength(0);
  });

  it('按 bookId 查询收藏状态', async () => {
    await fav.POST(req('POST', '/api/v1/favorites', { bookId: 'xiyouji' }));
    const res = await fav.GET(req('GET', '/api/v1/favorites?bookId=xiyouji'));
    expect((await res.json()).data.favorite).toBe(true);
  });

  it('跨读者隔离', async () => {
    await fav.POST(req('POST', '/api/v1/favorites', { bookId: 'xiyouji' }));
    const other = await fav.GET(req('GET', '/api/v1/favorites', undefined, 'r-lib-other'));
    expect((await other.json()).data).toHaveLength(0);
  });

  it('缺身份 401', async () => {
    const res = await fav.GET(req('GET', '/api/v1/favorites', undefined, null));
    expect(res.status).toBe(401);
  });
});

describe('书签', () => {
  it('添加后可查，含章节标题', async () => {
    const add = await bm.POST(req('POST', '/api/v1/bookmarks', { bookId: 'xiyouji', chapterIdx: 1, note: '好看' }));
    expect((await add.json()).data.added).toBe(true);

    const list = await bm.GET(req('GET', '/api/v1/bookmarks'));
    const items = (await list.json()).data;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      bookId: 'xiyouji',
      bookTitle: '西游记',
      chapterIdx: 1,
      chapterTitle: '第一回',
      note: '好看'
    });
  });

  it('同一章重复加书签幂等', async () => {
    await bm.POST(req('POST', '/api/v1/bookmarks', { bookId: 'xiyouji', chapterIdx: 1 }));
    const again = await bm.POST(req('POST', '/api/v1/bookmarks', { bookId: 'xiyouji', chapterIdx: 1 }));
    expect((await again.json()).data.added).toBe(false);
  });

  it('按书过滤并按章节升序', async () => {
    await bm.POST(req('POST', '/api/v1/bookmarks', { bookId: 'xiyouji', chapterIdx: 5 }));
    await bm.POST(req('POST', '/api/v1/bookmarks', { bookId: 'xiyouji', chapterIdx: 2 }));
    const list = await bm.GET(req('GET', '/api/v1/bookmarks?bookId=xiyouji'));
    const items = (await list.json()).data;
    expect(items.map((i: { chapterIdx: number }) => i.chapterIdx)).toEqual([2, 5]);
  });

  it('非法章节号 422', async () => {
    const res = await bm.POST(req('POST', '/api/v1/bookmarks', { bookId: 'xiyouji', chapterIdx: 0 }));
    expect(res.status).toBe(422);
  });

  it('删除书签', async () => {
    await bm.POST(req('POST', '/api/v1/bookmarks', { bookId: 'xiyouji', chapterIdx: 1 }));
    const list = await bm.GET(req('GET', '/api/v1/bookmarks'));
    const id = (await list.json()).data[0].id;
    const del = await bm.DELETE(req('DELETE', `/api/v1/bookmarks?id=${id}`));
    expect((await del.json()).data.removed).toBe(true);
    const after = await bm.GET(req('GET', '/api/v1/bookmarks'));
    expect((await after.json()).data).toHaveLength(0);
  });

  it('跨读者隔离', async () => {
    await bm.POST(req('POST', '/api/v1/bookmarks', { bookId: 'xiyouji', chapterIdx: 1 }));
    const other = await bm.GET(req('GET', '/api/v1/bookmarks', undefined, 'r-lib-other'));
    expect((await other.json()).data).toHaveLength(0);
  });
});
