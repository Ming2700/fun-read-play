import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let GET: (req: Request) => Promise<Response>;
let POST: (req: Request) => Promise<Response>;

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-gscore-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  vi.resetModules();
  db = await import('../src/lib/db');
  for (const f of ['001_init.sql', '002_audit_log.sql', '003_auth.sql']) {
    db.execScript(fs.readFileSync(`src/lib/db/migrations/${f}`, 'utf8'));
  }
  ({ GET, POST } = await import('../src/app/api/v1/scores/route'));
});

const req = (readerId: string | null, body?: unknown) =>
  new Request('http://localhost/api/v1/scores', {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(readerId ? { 'x-reader-id': readerId } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });

describe('游戏记录', () => {
  it('无记录返回空数组', async () => {
    const res = await GET(req('r-score-0001'));
    expect(res.status).toBe(200);
    expect((await res.json()).data).toEqual([]);
  });

  it('上报后可按时间倒序查到，含游戏标题', async () => {
    await POST(req('r-score-0002', { gameId: '2048', score: 1200, difficulty: 'normal', roundId: 'round-a1' }));
    await new Promise((r) => setTimeout(r, 12));
    await POST(req('r-score-0002', { gameId: 'snake', score: 300, difficulty: 'easy', roundId: 'round-b1' }));

    const rows = (await (await GET(req('r-score-0002'))).json()).data;
    expect(rows).toHaveLength(2);
    expect(rows[0].gameId).toBe('snake'); // 最新在前
    expect(rows[0].gameTitle).toBe('贪吃蛇');
    expect(rows[1].gameTitle).toBe('2048');
    expect(rows[1].score).toBe(1200);
  });

  it('最多返回 20 条', async () => {
    for (let i = 0; i < 25; i++) {
      await POST(req('r-score-0003', {
        gameId: 'memory',
        score: 100 + i,
        difficulty: 'normal',
        roundId: `round-${String(i).padStart(4, '0')}`
      }));
    }
    const rows = (await (await GET(req('r-score-0003'))).json()).data;
    expect(rows).toHaveLength(20);
  });

  it('不同读者互不可见', async () => {
    await POST(req('r-score-a', { gameId: '2048', score: 999, difficulty: 'normal', roundId: 'round-x' }));
    const other = await GET(req('r-score-b'));
    expect((await other.json()).data).toEqual([]);
  });

  it('缺身份返回 401', async () => {
    const res = await GET(req(null));
    expect(res.status).toBe(401);
  });

  it('meta 原样返回', async () => {
    await POST(req('r-score-0004', {
      gameId: '2048',
      score: 800,
      difficulty: 'hard',
      roundId: 'round-meta',
      meta: { tiles: 128 }
    }));
    const rows = (await (await GET(req('r-score-0004'))).json()).data;
    expect(rows[0].meta).toMatchObject({ tiles: 128 });
  });
});
