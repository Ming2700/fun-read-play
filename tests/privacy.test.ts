import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let svc: typeof import('../src/modules/auth/service');
let exportRoute: { GET: Function };
let deleteRoute: { POST: Function };

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-priv-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  process.env.RATE_LIMIT_ENABLED = 'off';
  vi.resetModules();
  db = await import('../src/lib/db');
  for (const f of ['001_init.sql','002_audit_log.sql','003_auth.sql','004_bookmarks.sql','005_notifications.sql','006_announcements.sql','007_preferences.sql','009_feedback.sql']) {
    db.execScript(fs.readFileSync(`src/lib/db/migrations/${f}`, 'utf8'));
  }
  svc = await import('../src/modules/auth/service');
  exportRoute = await import('../src/app/api/v1/me/export/route');
  deleteRoute = await import('../src/app/api/v1/me/delete/route');
});

const R = 'r-priv-0001';

function seedData(readerId = R) {
  db.exec('INSERT INTO reading_progress(reader_id,book_id,chapter_idx,percent,updated_at) VALUES (?,?,?,?,?)',
    [readerId, 'xiyouji', 3, 0.9, new Date().toISOString()]);
  db.exec('INSERT INTO game_scores(reader_id,game_id,score,meta_json,created_at) VALUES (?,?,?,?,?)',
    [readerId, '2048', 1200, '{}', new Date().toISOString()]);
  db.exec('INSERT INTO points_ledger(reader_id,delta,reason,ref_type,ref_id,created_at) VALUES (?,?,?,?,?,?)',
    [readerId, 5, 'chapter.read', 'chapter', 'x1', new Date().toISOString()]);
  db.exec('INSERT INTO favorites(reader_id,book_id,created_at) VALUES (?,?,?)',
    [readerId, 'xiyouji', new Date().toISOString()]);
  db.exec('INSERT INTO bookmarks(reader_id,book_id,chapter_idx,note,created_at) VALUES (?,?,?,?,?)',
    [readerId, 'xiyouji', 3, '好看', new Date().toISOString()]);
  db.exec('INSERT INTO preferences(reader_id,key,value,updated_at) VALUES (?,?,?,?)',
    [readerId, 'theme', 'dark', new Date().toISOString()]);
  db.exec('INSERT INTO feedback(reader_id,kind,title,body,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?)',
    [readerId, 'bug', '标题够长', '内容内容内容内容', 'open', new Date().toISOString(), new Date().toISOString()]);
}

describe('数据导出', () => {
  it('导出包含全部个人数据分组', async () => {
    seedData();
    const res = await exportRoute.GET(
      new Request('http://localhost/api/v1/me/export', { headers: { 'x-reader-id': R } })
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toContain('attachment');

    const data = await res.json();
    expect(data.readerId).toBe(R);
    expect(data.readingProgress).toHaveLength(1);
    expect(data.gameScores).toHaveLength(1);
    expect(data.points).toHaveLength(1);
    expect(data.favorites).toHaveLength(1);
    expect(data.bookmarks).toHaveLength(1);
    expect(data.preferences).toHaveLength(1);
    expect(data.feedback).toHaveLength(1);
    expect(data.account).toBeNull();
  });

  it('登录用户导出含账号信息', async () => {
    const { user, token } = svc.register({ username: 'export1', password: 'abc12345' });
    svc.bindAnonymous(R, user.id);
    seedData();
    const res = await exportRoute.GET(
      new Request('http://localhost/api/v1/me/export', {
        headers: { 'x-reader-id': R, 'x-session-token': token }
      })
    );
    const data = await res.json();
    expect(data.account.username).toBe('export1');
    expect(JSON.stringify(data)).not.toContain('password');
  });

  it('缺身份 401', async () => {
    const res = await exportRoute.GET(new Request('http://localhost/api/v1/me/export'));
    expect(res.status).toBe(401);
  });
});

describe('注销', () => {
  const post = (body: unknown, headers: Record<string, string> = { 'x-reader-id': R }) =>
    new Request('http://localhost/api/v1/me/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body)
    });

  it('匿名注销清空全部数据', async () => {
    seedData();
    const res = await deleteRoute.POST(post({ confirm: true }));
    expect(res.status).toBe(200);
    const d = (await res.json()).data;
    expect(d.deleted).toBe(true);

    expect(db.queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM reading_progress')!.n).toBe(0);
    expect(db.queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM game_scores')!.n).toBe(0);
    expect(db.queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM favorites')!.n).toBe(0);
    expect(db.queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM readers')!.n).toBe(0);
  });

  it('缺 confirm 拒绝（防误触）', async () => {
    const res = await deleteRoute.POST(post({}));
    expect(res.status).toBe(422);
  });

  it('登录用户必须匹配用户名', async () => {
    const { user, token } = svc.register({ username: 'del1', password: 'abc12345' });
    svc.bindAnonymous(R, user.id);
    const bad = await deleteRoute.POST(
      post({ confirm: true, username: 'wrong' }, { 'x-reader-id': R, 'x-session-token': token })
    );
    expect(bad.status).toBe(422);
    expect(db.queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM users')!.n).toBe(1);

    const good = await deleteRoute.POST(
      post({ confirm: true, username: 'del1' }, { 'x-reader-id': R, 'x-session-token': token })
    );
    expect(good.status).toBe(200);
    expect(db.queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM users')!.n).toBe(0);
    expect(db.queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM sessions')!.n).toBe(0);
  });

  it('注销写审计（不保留内容）', async () => {
    seedData();
    await deleteRoute.POST(post({ confirm: true }));
    const row = db.queryOne<{ detail_json: string }>(
      "SELECT detail_json FROM audit_log WHERE target_type='reader' ORDER BY id DESC LIMIT 1"
    );
    expect(row).toBeTruthy();
    const detail = JSON.parse(row!.detail_json);
    expect(detail.event).toBe('account_delete');
    expect(JSON.stringify(detail)).not.toContain('好看'); // 不保留用户内容
  });
});
