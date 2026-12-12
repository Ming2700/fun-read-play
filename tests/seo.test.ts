import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let sitemap: () => import('next').MetadataRoute.Sitemap;
let robots: () => import('next').MetadataRoute.Robots;

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-seo-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  process.env.NEXT_PUBLIC_SITE_URL = 'https://example.com';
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
    ('xiyouji',1,'第一回','x',1), ('xiyouji',2,'第二回','y',1)`);
  db.exec(
    `INSERT INTO announcements(title,body,pinned,status,published_at,created_at,updated_at)
     VALUES ('公告一','内容',1,'published','2026-01-01','2026-01-01','2026-01-01')`
  );
  db.exec(
    `INSERT INTO announcements(title,body,pinned,status,published_at,created_at,updated_at)
     VALUES ('草稿','内容',0,'draft',NULL,'2026-01-01','2026-01-01')`
  );
  ({ default: sitemap } = await import('../src/app/sitemap'));
  ({ default: robots } = await import('../src/app/robots'));
});

describe('sitemap', () => {
  it('包含静态页、游戏、书、章节、公告', () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls).toContain('https://example.com/');
    expect(urls).toContain('https://example.com/games');
    expect(urls).toContain('https://example.com/read');
    expect(urls.some((u) => u.includes('/games/2048'))).toBe(true);
    expect(urls).toContain('https://example.com/read/xiyouji');
    expect(urls).toContain('https://example.com/read/xiyouji/1');
    expect(urls).toContain('https://example.com/read/xiyouji/2');
  });

  it('草稿公告不进 sitemap', () => {
    const urls = sitemap().map((e) => e.url);
    expect(urls.filter((u) => u.includes('/announcements/'))).toHaveLength(1);
  });

  it('每条都有 lastModified 与 priority', () => {
    for (const e of sitemap()) {
      expect(e.lastModified).toBeTruthy();
      expect(typeof e.priority).toBe('number');
    }
  });
});

describe('robots', () => {
  it('禁止抓 /admin 与 /api', () => {
    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    const disallow = rules.flatMap((x) => (Array.isArray(x.disallow) ? x.disallow : [x.disallow]));
    expect(disallow).toContain('/admin');
    expect(disallow).toContain('/api/');
  });

  it('声明 sitemap 地址', () => {
    expect(robots().sitemap).toBe('https://example.com/sitemap.xml');
  });
});
