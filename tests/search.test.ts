import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let GET: (req: Request) => Promise<Response>;

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-srch-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  vi.resetModules();
  db = await import('../src/lib/db');
  for (const f of ['001_init.sql', '002_audit_log.sql', '006_announcements.sql']) {
    db.execScript(fs.readFileSync(`src/lib/db/migrations/${f}`, 'utf8'));
  }
  db.exec(
    `INSERT INTO books(id,title,author,dynasty,description,source_json,chapter_count,char_count)
     VALUES ('xiyouji','西游记','吴承恩','明','','{}',2,20)`
  );
  db.exec(`INSERT INTO chapters(book_id,idx,title,content,char_count) VALUES
    ('xiyouji',1,'第一回 灵根育孕源流出','x',1),
    ('xiyouji',2,'第二回 悟彻菩提真妙理','y',1)`);
  db.exec(
    `INSERT INTO announcements(title,body,pinned,status,published_at,created_at,updated_at)
     VALUES ('开站公告','欢迎来到西游记主题站',1,'published','2026-01-01','2026-01-01','2026-01-01')`
  );
  db.exec(
    `INSERT INTO announcements(title,body,pinned,status,published_at,created_at,updated_at)
     VALUES ('草稿公告','西游记相关',0,'draft',NULL,'2026-01-01','2026-01-01')`
  );
  ({ GET } = await import('../src/app/api/v1/search/route'));
});

const search = (q: string) =>
  GET(new Request(`http://localhost/api/v1/search?q=${encodeURIComponent(q)}`));

describe('全局搜索', () => {
  it('匹配书名', async () => {
    const res = await search('西游');
    const hits = (await res.json()).data.hits;
    expect(hits.find((h: { type: string }) => h.type === 'book')).toMatchObject({
      title: '西游记',
      link: '/read/xiyouji'
    });
  });

  it('匹配作者', async () => {
    const hits = (await (await search('吴承恩')).json()).data.hits;
    expect(hits.some((h: { type: string }) => h.type === 'book')).toBe(true);
  });

  it('匹配章节标题', async () => {
    const hits = (await (await search('菩提')).json()).data.hits;
    const ch = hits.find((h: { type: string }) => h.type === 'chapter');
    expect(ch.title).toContain('悟彻菩提');
    expect(ch.link).toBe('/read/xiyouji/2');
  });

  it('只搜已发布公告', async () => {
    const hits = (await (await search('西游记')).json()).data.hits;
    const anns = hits.filter((h: { type: string }) => h.type === 'announcement');
    // 已发布的那条正文含「西游记」
    expect(anns.length).toBe(1);
    expect(anns[0].title).toBe('开站公告');
  });

  it('空查询返回空结果', async () => {
    const hits = (await (await search('')).json()).data.hits;
    expect(hits).toEqual([]);
  });

  it('无匹配返回空数组', async () => {
    const hits = (await (await search('不存在的内容zzz')).json()).data.hits;
    expect(hits).toEqual([]);
  });

  it('通配符被转义（% 不会匹配全部）', async () => {
    const hits = (await (await search('%')).json()).data.hits;
    expect(hits).toEqual([]);
  });

  it('超长查询被截断不报错', async () => {
    const res = await search('西'.repeat(200));
    expect(res.status).toBe(200);
  });
});
