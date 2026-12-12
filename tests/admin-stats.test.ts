import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let svc: typeof import('../src/modules/auth/service');
let repo: typeof import('../src/modules/auth/repository');
let GET: (req: Request) => Promise<Response>;

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-stats-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  vi.resetModules();
  db = await import('../src/lib/db');
  for (const f of ['001_init.sql', '002_audit_log.sql', '003_auth.sql', '004_bookmarks.sql', '005_notifications.sql', '006_announcements.sql', '007_preferences.sql']) {
    db.execScript(fs.readFileSync(`src/lib/db/migrations/${f}`, 'utf8'));
  }
  svc = await import('../src/modules/auth/service');
  repo = await import('../src/modules/auth/repository');
  ({ GET } = await import('../src/app/api/v1/admin/stats/route'));
});

const req = (token?: string) =>
  new Request('http://localhost/api/v1/admin/stats', {
    headers: token ? { 'x-session-token': token } : {}
  });

function admin() {
  const { user, token } = svc.register({ username: 'root1', password: 'abc12345' });
  repo.setUserRole(user.id, 'admin');
  return token;
}

describe('仪表盘统计', () => {
  it('无会话 401', async () => {
    expect((await GET(req())).status).toBe(401);
  });

  it('普通用户 403', async () => {
    const { token } = svc.register({ username: 'plain3', password: 'abc12345' });
    expect((await GET(req(token))).status).toBe(403);
  });

  it('admin 返回分组统计', async () => {
    db.exec(
      `INSERT INTO books(id,title,author,dynasty,description,source_json,chapter_count,char_count)
       VALUES ('b1','书','作者','朝代','','{}',1,10)`
    );
    db.exec(`INSERT INTO chapters(book_id,idx,title,content,char_count) VALUES ('b1',1,'第一章','正文',2)`);

    const res = await GET(req(admin()));
    expect(res.status).toBe(200);
    const d = (await res.json()).data;
    expect(d.content.books).toBe(1);
    expect(d.content.chapters).toBe(1);
    expect(d.people.users).toBe(1); // admin 自己
    expect(d.ops.auditLogs).toBeGreaterThanOrEqual(0);
    expect(typeof d.activity.gameScores).toBe('number');
  });

  it('近 7 天增量字段存在', async () => {
    const res = await GET(req(admin()));
    const d = (await res.json()).data;
    expect(d.people.recentUsers).toBe(1);
    expect(typeof d.activity.recentGames).toBe('number');
  });
});
