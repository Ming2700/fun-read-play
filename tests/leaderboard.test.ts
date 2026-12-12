import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let GET: (req: Request) => Promise<Response>;
let scores: { POST: Function };
let guard: typeof import('../src/modules/games/score-guard');

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-lb-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  process.env.NEXT_PUBLIC_FEATURE_FLAGS = 'leaderboard';
  vi.resetModules();
  db = await import('../src/lib/db');
  for (const f of ['001_init.sql', '002_audit_log.sql', '003_auth.sql']) {
    db.execScript(fs.readFileSync(`src/lib/db/migrations/${f}`, 'utf8'));
  }
  ({ GET } = await import('../src/app/api/v1/leaderboard/route'));
  scores = await import('../src/app/api/v1/scores/route');
  guard = await import('../src/modules/games/score-guard');
});

const post = (readerId: string, body: unknown) =>
  new Request('http://localhost/api/v1/scores', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-reader-id': readerId },
    body: JSON.stringify(body)
  });

const lb = (query = '', readerId?: string) =>
  new Request('http://localhost/api/v1/leaderboard' + query, {
    headers: readerId ? { 'x-reader-id': readerId } : {}
  });

describe('分数合理性校验', () => {
  it('正常分数通过', () => {
    expect(guard.checkScore({ gameId: '2048', score: 5000 }).ok).toBe(true);
  });

  it('超出理论上界标记 suspicious', () => {
    const r = guard.checkScore({ gameId: 'snake', score: 999999 });
    expect(r.ok).toBe(false);
    expect(r.suspicious).toBe(true);
    expect(r.reason).toContain('上界');
  });

  it('负数拒绝', () => {
    expect(guard.checkScore({ gameId: 'memory', score: -1 }).ok).toBe(false);
  });

  it('耗时过短标记 suspicious', () => {
    const r = guard.checkScore({ gameId: '2048', score: 5000, durationSec: 2 });
    expect(r.suspicious).toBe(true);
    expect(r.reason).toContain('耗时');
  });

  it('未知游戏拒绝', () => {
    expect(guard.checkScore({ gameId: 'nope', score: 10 }).ok).toBe(false);
  });
});

describe('排行榜', () => {
  it('按每人最高分排序', async () => {
    await scores.POST(post('r-lb-a0001', { gameId: '2048', score: 1200, roundId: 'round-a1x' }));
    await scores.POST(post('r-lb-a0001', { gameId: '2048', score: 3000, roundId: 'round-a2x' }));
    await scores.POST(post('r-lb-b0001', { gameId: '2048', score: 2000, roundId: 'round-b1x' }));

    const res = await GET(lb('?game=2048'));
    const rows = (await res.json()).data.rows;
    expect(rows[0]).toMatchObject({ readerId: 'r-lb-a0001', score: 3000, rank: 1 });
    expect(rows[1]).toMatchObject({ readerId: 'r-lb-b0001', score: 2000, rank: 2 });
    expect(rows).toHaveLength(2);
  });

  it('suspicious 记录不进榜', async () => {
    await scores.POST(post('r-lb-c0001', { gameId: 'snake', score: 999999, roundId: 'round-c1x' }));
    await scores.POST(post('r-lb-d0001', { gameId: 'snake', score: 500, roundId: 'round-d1x' }));

    const res = await GET(lb('?game=snake'));
    const rows = (await res.json()).data.rows;
    expect(rows).toHaveLength(1);
    expect(rows[0].readerId).toBe('r-lb-d0001');
  });

  it('总分榜汇总多游戏', async () => {
    await scores.POST(post('r-lb-e0001', { gameId: '2048', score: 1000, roundId: 'round-e1x' }));
    await scores.POST(post('r-lb-e0001', { gameId: 'memory', score: 800, roundId: 'round-e2x' }));
    await scores.POST(post('r-lb-f0001', { gameId: '2048', score: 1500, roundId: 'round-f1x' }));

    const res = await GET(lb());
    const rows = (await res.json()).data.rows;
    expect(rows[0]).toMatchObject({ readerId: 'r-lb-e0001', score: 1800 });
    expect(rows[1]).toMatchObject({ readerId: 'r-lb-f0001', score: 1500 });
  });

  it('返回自己的排名', async () => {
    await scores.POST(post('r-lb-g0001', { gameId: '2048', score: 100, roundId: 'round-g1x' }));
    await scores.POST(post('r-lb-h0001', { gameId: '2048', score: 900, roundId: 'round-h1x' }));
    const res = await GET(lb('?game=2048', 'r-lb-g0001'));
    expect((await res.json()).data.myRank).toBe(2);
  });

  it('未知游戏 404', async () => {
    const res = await GET(lb('?game=nope'));
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('unknown_game');
  });

  it('flag 关闭时 404', async () => {
    process.env.NEXT_PUBLIC_FEATURE_FLAGS = '';
    vi.resetModules();
    const fresh = await import('../src/app/api/v1/leaderboard/route');
    const res = await fresh.GET(lb('?game=2048'));
    expect(res.status).toBe(404);
  });
});
