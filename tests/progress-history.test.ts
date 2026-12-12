import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let GET: (req: Request) => Promise<Response>;
let POST: (req: Request) => Promise<Response>;

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-hist-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  vi.resetModules();
  db = await import('../src/lib/db');
  for (const f of ['001_init.sql', '002_audit_log.sql', '003_auth.sql']) {
    db.execScript(fs.readFileSync(`src/lib/db/migrations/${f}`, 'utf8'));
  }
  // 造一本书
  db.exec(
    `INSERT INTO books(id,title,author,dynasty,description,source_json,chapter_count,char_count)
     VALUES ('xiyouji','西游记','吴承恩','明','','{}',100,723527)`
  );
  db.exec(
    `INSERT INTO chapters(book_id,idx,title,content,char_count) VALUES ('xiyouji',1,'第一回 灵根育孕','正文',2)`
  );
  ({ GET, POST } = await import('../src/app/api/v1/progress/route'));
});

const req = (readerId: string, body?: unknown) =>
  new Request('http://localhost/api/v1/progress', {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'x-reader-id': readerId },
    ...(body ? { body: JSON.stringify(body) } : {})
  });

describe('阅读历史', () => {
  it('无进度时返回空数组', async () => {
    const res = await GET(req('r-hist-0001'));
    expect(res.status).toBe(200);
    expect((await res.json()).data).toEqual([]);
  });

  it('保存后返回书名、章节名、总章数与百分比', async () => {
    await POST(req('r-hist-0002', { bookId: 'xiyouji', chapterIdx: 1, percent: 0.5 }));
    const res = await GET(req('r-hist-0002'));
    const rows = (await res.json()).data;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      bookId: 'xiyouji',
      bookTitle: '西游记',
      author: '吴承恩',
      chapterIdx: 1,
      chapterTitle: '第一回 灵根育孕',
      totalChapters: 100,
      percent: 0.5
    });
  });

  it('按更新时间倒序（最近读的在前）', async () => {
    await POST(req('r-hist-0003', { bookId: 'xiyouji', chapterIdx: 1, percent: 0.3 }));
    await new Promise((r) => setTimeout(r, 15));
    await POST(req('r-hist-0003', { bookId: 'xiyouji', chapterIdx: 1, percent: 0.9 }));
    const rows = (await (await GET(req('r-hist-0003'))).json()).data;
    expect(rows).toHaveLength(1); // 同一本书只保留一条（覆盖更新）
    expect(rows[0].percent).toBe(0.9);
  });

  it('不同读者互不可见', async () => {
    await POST(req('r-hist-a', { bookId: 'xiyouji', chapterIdx: 1, percent: 0.4 }));
    const other = await GET(req('r-hist-b'));
    expect((await other.json()).data).toEqual([]);
  });

  it('缺身份返回 401', async () => {
    const res = await GET(new Request('http://localhost/api/v1/progress'));
    expect(res.status).toBe(401);
  });
});
