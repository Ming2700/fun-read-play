/**
 * 积分账本测试（真实 SQLite，临时库）
 *
 * 契约来源：docs/API.md「积分规则」
 * - 账本只追加，余额 = SUM(delta)
 * - 幂等键 UNIQUE(reader_id, reason, ref_type, ref_id)，同一事件只能记一次
 * - 读完一章 +5，且「每章每天一次」——同一天重复读不重复加，隔天可再加
 *
 * ⚠️ 前置依赖：src/modules/points/ledger.ts（Backend / feat/points-achievements）
 * 该模块当前不在本分支，检测不到时整组用例 skip 并打印告警；模块落地后自动激活。
 * 入参签名集中收敛在下方 ADAPTER 中，若实际签名不同只改这一处。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const LEDGER_SOURCE = path.join(process.cwd(), 'src/modules/points/ledger.ts');
const MIGRATION_FILE = path.join(process.cwd(), 'src/lib/db/migrations/001_init.sql');
const ledgerExists = fs.existsSync(LEDGER_SOURCE);

if (!ledgerExists) {
  console.warn(
    `\n[ledger.test] 跳过：${LEDGER_SOURCE} 不存在。` +
      '积分账本属于 feat/points-achievements，本分支（feat/data-layer）未包含，' +
      '待 Backend-Agent 合并后本测试自动生效。\n'
  );
}

type Db = typeof import('../src/lib/db');

type HistoryRow = {
  id: number;
  delta: number;
  reason: string;
  refType: string | null;
  refId: string | null;
  createdAt: string;
};

type Ledger = {
  earn(input: {
    readerId: string;
    delta: number;
    reason: string;
    refType?: string | null;
    refId?: string | null;
  }): boolean;
  balanceOf(readerId: string): number;
  historyOf(readerId: string, limit?: number): HistoryRow[];
  rewardChapterRead(readerId: string, bookId: string, chapterIdx: number): boolean;
  rewardGame(readerId: string, gameId: string, score: number, difficulty?: string, meta?: unknown): unknown;
};

/** 兼容对象入参与位置入参两种写法，避免签名漂移时整组测试失真 */
function adaptEarn(mod: any): Ledger['earn'] {
  return (input) => {
    const fn = mod.earn as (...a: unknown[]) => boolean;
    if (fn.length <= 1) return Boolean(fn.call(mod, input));
    return Boolean(fn.call(mod, input.readerId, input.delta, input.reason, input.refType ?? null, input.refId ?? null));
  };
}

const READER = 'r-11111111-2222-3333-4444-555555555555';
const READER_B = 'r-99999999-8888-7777-6666-555555555555';

let db: Db;
let ledger: Ledger;
const created: string[] = [];

function makeLedger(mod: any): Ledger {
  return {
    earn: adaptEarn(mod),
    balanceOf: (readerId) => Number(mod.balanceOf(readerId)),
    historyOf: (readerId, limit) => mod.historyOf(readerId, limit) as HistoryRow[],
    rewardChapterRead: (readerId, bookId, chapterIdx) => {
      const fn = mod.rewardChapterRead as (...a: unknown[]) => unknown;
      if (fn.length >= 3) return Boolean(fn.call(mod, readerId, bookId, chapterIdx));
      return Boolean(fn.call(mod, { readerId, bookId, chapterIdx }));
    },
    rewardGame: (...args) => mod.rewardGame(...args)
  };
}

/** 直接查库求和，作为 balanceOf 的独立参照 */
function sumDelta(readerId: string): number {
  const row = db.queryOne<{ total: number | null }>(
    'SELECT COALESCE(SUM(delta), 0) AS total FROM points_ledger WHERE reader_id = ?',
    [readerId]
  );
  return Number(row?.total ?? 0);
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-12T10:00:00.000Z'));

  const file = `/tmp/frp-test-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.DATABASE_FILE = file;
  created.push(file, `${file}-wal`, `${file}-shm`);

  vi.resetModules();
  db = await import('../src/lib/db');
  db.execScript(fs.readFileSync(MIGRATION_FILE, 'utf8'));

  // @ts-ignore ledger.ts 属 feat/points-achievements，本分支尚未包含；运行时由 ledgerExists 守卫
  const mod = await import('../src/modules/points/ledger');
  ledger = makeLedger(mod);
});

afterEach(() => {
  vi.useRealTimers();
});

afterEach(() => {
  for (const f of created) {
    try {
      fs.rmSync(f, { force: true });
    } catch {
      /* ignore */
    }
  }
  created.length = 0;
});

describe.skipIf(!ledgerExists)('积分账本：幂等与余额', () => {
  it('earn 首次写入返回 true，余额等于该笔 delta', () => {
    const ok = ledger.earn({
      readerId: READER,
      delta: 5,
      reason: 'chapter.read',
      refType: 'chapter',
      refId: 'xiyouji:1:2026-12-12'
    });
    expect(ok).toBe(true);
    expect(ledger.balanceOf(READER)).toBe(5);
  });

  it('同一 reader+reason+refType+refId 第二次返回 false，余额不重复增加', () => {
    const input = {
      readerId: READER,
      delta: 5,
      reason: 'chapter.read',
      refType: 'chapter',
      refId: 'xiyouji:1:2026-12-12'
    };
    expect(ledger.earn(input)).toBe(true);
    expect(ledger.earn(input)).toBe(false);

    expect(ledger.balanceOf(READER)).toBe(5);
    expect(db.query<{ id: number }>('SELECT id FROM points_ledger WHERE reader_id = ?', [READER])).toHaveLength(1);
  });

  it('不同 refId 累加正确，balanceOf 等于 SUM(delta)', () => {
    const rows = [
      { delta: 5, reason: 'chapter.read', refId: 'xiyouji:1:2026-12-12' },
      { delta: 7, reason: 'game.complete', refId: '2048:2026-12-12T10:00:00Z' },
      { delta: 3, reason: 'game.complete', refId: 'snake:2026-12-12T10:05:00Z' }
    ];
    for (const r of rows) {
      expect(
        ledger.earn({ readerId: READER, delta: r.delta, reason: r.reason, refType: 'chapter', refId: r.refId })
      ).toBe(true);
    }

    expect(ledger.balanceOf(READER)).toBe(15);
    expect(ledger.balanceOf(READER)).toBe(sumDelta(READER));
  });

  it('余额按 reader 隔离，互不影响', () => {
    ledger.earn({ readerId: READER, delta: 5, reason: 'chapter.read', refType: 'chapter', refId: 'a:1:2026-12-12' });
    ledger.earn({ readerId: READER_B, delta: 9, reason: 'chapter.read', refType: 'chapter', refId: 'a:1:2026-12-12' });

    expect(ledger.balanceOf(READER)).toBe(5);
    expect(ledger.balanceOf(READER_B)).toBe(9);
  });

  it('负数 delta（扣减/回滚）能记录，并计入余额', () => {
    ledger.earn({ readerId: READER, delta: 10, reason: 'game.complete', refType: 'game', refId: '2048:t1' });
    const ok = ledger.earn({ readerId: READER, delta: -4, reason: 'manual.adjust', refType: 'game', refId: '2048:t1:undo' });

    expect(ok).toBe(true);
    expect(ledger.balanceOf(READER)).toBe(6);
    expect(ledger.balanceOf(READER)).toBe(sumDelta(READER));

    const negative = ledger.historyOf(READER).filter((r) => r.delta < 0);
    expect(negative).toHaveLength(1);
    expect(negative[0]?.delta).toBe(-4);
  });
});

describe.skipIf(!ledgerExists)('积分账本：流水查询', () => {
  it('historyOf 按 id 倒序返回', () => {
    for (let i = 1; i <= 3; i += 1) {
      ledger.earn({ readerId: READER, delta: i, reason: 'game.complete', refType: 'game', refId: `2048:t${i}` });
    }

    const history = ledger.historyOf(READER);
    expect(history).toHaveLength(3);
    const ids = history.map((h) => h.id);
    expect(ids).toEqual([...ids].sort((a, b) => b - a));
    expect(history[0]?.delta).toBe(3);
  });

  it('historyOf 的 limit 生效，返回最新的 N 条', () => {
    for (let i = 1; i <= 5; i += 1) {
      ledger.earn({ readerId: READER, delta: i, reason: 'game.complete', refType: 'game', refId: `2048:t${i}` });
    }

    const limited = ledger.historyOf(READER, 2);
    expect(limited).toHaveLength(2);
    expect(limited.map((h) => h.delta)).toEqual([5, 4]);
  });

  it('空读者：余额为 0，流水为空数组', () => {
    expect(ledger.balanceOf('r-00000000-0000-0000-0000-000000000000')).toBe(0);
    expect(ledger.historyOf('r-00000000-0000-0000-0000-000000000000')).toEqual([]);
  });
});

describe.skipIf(!ledgerExists)('积分账本：读章奖励（每章每天一次）', () => {
  it('同一天同一章只加一次积分', () => {
    const first = ledger.rewardChapterRead(READER, 'xiyouji', 1);
    const balanceAfterFirst = ledger.balanceOf(READER);
    expect(first).toBe(true);
    expect(balanceAfterFirst).toBeGreaterThan(0);

    const second = ledger.rewardChapterRead(READER, 'xiyouji', 1);
    expect(second).toBe(false);
    expect(ledger.balanceOf(READER)).toBe(balanceAfterFirst);
    expect(sumDelta(READER)).toBe(balanceAfterFirst);
  });

  it('同一天不同章可各加一次', () => {
    expect(ledger.rewardChapterRead(READER, 'xiyouji', 1)).toBe(true);
    expect(ledger.rewardChapterRead(READER, 'xiyouji', 2)).toBe(true);
    expect(ledger.historyOf(READER)).toHaveLength(2);
  });

  it('同一章隔天可再次加积分', () => {
    expect(ledger.rewardChapterRead(READER, 'xiyouji', 1)).toBe(true);

    vi.setSystemTime(new Date('2026-12-13T10:00:00.000Z'));
    expect(ledger.rewardChapterRead(READER, 'xiyouji', 1)).toBe(true);

    expect(ledger.historyOf(READER)).toHaveLength(2);
  });

  it('读章流水的 refId 含书、章号与日期（与 API.md 幂等键一致）', () => {
    ledger.rewardChapterRead(READER, 'xiyouji', 7);
    const row = ledger.historyOf(READER)[0];
    expect(String(row?.refId)).toContain('xiyouji');
    expect(String(row?.refId)).toContain('7');
    expect(String(row?.refId)).toContain('2026-12-12');
  });
});
