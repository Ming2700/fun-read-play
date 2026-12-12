import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let repo: typeof import('../src/modules/challenges/repository');
let GET: (req: Request) => Promise<Response>;
let progress: (req: Request, ctx: { params: Promise<{ id: string }> }) => Promise<Response>;

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-chal-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  process.env.NEXT_PUBLIC_FEATURE_FLAGS = 'daily_challenge';
  vi.resetModules();
  db = await import('../src/lib/db');
  for (const f of ['001_init.sql', '002_audit_log.sql', '008_challenges.sql']) {
    db.execScript(fs.readFileSync(`src/lib/db/migrations/${f}`, 'utf8'));
  }
  repo = await import('../src/modules/challenges/repository');
  ({ GET } = await import('../src/app/api/v1/challenges/route'));
  ({ POST: progress } = await import('../src/app/api/v1/challenges/[id]/progress/route'));
});

const R = 'r-chal-0001';
const req = (readerId?: string) =>
  new Request('http://localhost/api/v1/challenges', {
    headers: readerId ? { 'x-reader-id': readerId } : {}
  });

describe('每日挑战', () => {
  it('生成今天的两个挑战（游戏 + 阅读）', () => {
    const list = repo.listToday(R);
    expect(list).toHaveLength(2);
    expect(list.map((c) => c.kind).sort()).toEqual(['game', 'reading']);
  });

  it('同一天重复调用不重复生成', () => {
    repo.listToday(R);
    repo.listToday(R);
    const n = db.queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM challenges');
    expect(n!.n).toBe(2);
  });

  it('不同日期生成不同挑战', () => {
    const d1 = repo.listToday(R, new Date('2026-12-12T00:00:00Z'));
    const d2 = repo.listToday(R, new Date('2026-12-13T00:00:00Z'));
    expect(d1[0]!.day).not.toBe(d2[0]!.day);
  });

  it('每天生成结果确定性（同日期两次一致）', () => {
    const a = repo.listToday(R, new Date('2026-12-15T00:00:00Z'));
    const b = repo.listToday(R, new Date('2026-12-15T00:00:00Z'));
    expect(a.map((c) => c.title)).toEqual(b.map((c) => c.title));
  });

  it('进度达标标记完成，且只完成一次', () => {
    const [first] = repo.listToday(R);
    const r1 = repo.reportProgress({ readerId: R, challengeId: first!.id, value: first!.target });
    expect(r1.completedNow).toBe(true);

    const r2 = repo.reportProgress({ readerId: R, challengeId: first!.id, value: first!.target + 100 });
    expect(r2.completedNow).toBe(false); // 不重复完成
  });

  it('未达标不完成，best 取最大值', () => {
    const [first] = repo.listToday(R);
    // 取一个明确小于目标的值（阅读挑战目标为 2-3 章，游戏挑战目标更大）
    const below = Math.max(1, first!.target - 1);
    repo.reportProgress({ readerId: R, challengeId: first!.id, value: 1 });
    repo.reportProgress({ readerId: R, challengeId: first!.id, value: below });
    const list = repo.listToday(R);
    const c = list.find((x) => x.id === first!.id)!;
    expect(c.best).toBe(below);
    expect(c.completed).toBe(false);
  });

  it('API 返回今日挑战与完成数', async () => {
    const res = await GET(req(R));
    const d = (await res.json()).data;
    expect(d.challenges).toHaveLength(2);
    expect(d.completedCount).toBe(0);
  });

  it('达标记积分，重复上报不重复给', async () => {
    const list = (await (await GET(req(R))).json()).data.challenges;
    const target = list.find((c: { kind: string }) => c.kind === 'game');

    const r1 = await progress(
      new Request('http://localhost/x', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-reader-id': R },
        body: JSON.stringify({ value: target.target })
      }),
      { params: Promise.resolve({ id: String(target.id) }) }
    );
    const d1 = (await r1.json()).data;
    expect(d1.completedNow).toBe(true);
    expect(d1.earned).toBe(target.reward);

    const r2 = await progress(
      new Request('http://localhost/x', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-reader-id': R },
        body: JSON.stringify({ value: target.target })
      }),
      { params: Promise.resolve({ id: String(target.id) }) }
    );
    expect((await r2.json()).data.earned).toBe(0);
  });

  it('flag 关闭时 404', async () => {
    process.env.NEXT_PUBLIC_FEATURE_FLAGS = '';
    vi.resetModules();
    const fresh = await import('../src/app/api/v1/challenges/route');
    expect((await fresh.GET(req(R))).status).toBe(404);
  });
});
