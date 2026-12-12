/**
 * 积分账本
 *
 * 原则：只追加，永不直接改余额。余额 = SUM(delta)。
 * 幂等：UNIQUE(reader_id, reason, ref_type, ref_id)，同一事件重复上报只记一次。
 * 好处：可审计、可回溯、未来接排行榜/兑换/反作弊只需加查询不改模型。
 */
import { exec, query, queryOne, transaction } from '@/lib/db';
import { emit } from '@/lib/events/bus';

export interface LedgerEntry {
  id: number;
  delta: number;
  reason: string;
  refType: string | null;
  refId: string | null;
  createdAt: string;
}

export interface EarnInput {
  readerId: string;
  delta: number;
  reason: string;
  refType?: string;
  refId?: string;
}

/** 记一笔账；重复事件返回 false（不重复加币） */
export function earn(input: EarnInput): boolean {
  const { readerId, delta, reason, refType = null, refId = null } = input;
  if (!readerId || !Number.isFinite(delta) || delta === 0) return false;

  return transaction(() => {
    const existing = queryOne<{ id: number }>(
      `SELECT id FROM points_ledger
       WHERE reader_id = ? AND reason = ? AND IFNULL(ref_type,'') = IFNULL(?, '')
         AND IFNULL(ref_id,'') = IFNULL(?, '')`,
      [readerId, reason, refType, refId]
    );
    if (existing) return false;

    exec(
      `INSERT INTO points_ledger(reader_id, delta, reason, ref_type, ref_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [readerId, delta, reason, refType, refId, new Date().toISOString()]
    );

    const balance = balanceOf(readerId);
    emit({ type: 'points.changed', readerId, delta, reason, balance });
    return true;
  });
}

export function balanceOf(readerId: string): number {
  const row = queryOne<{ n: number | null }>(
    'SELECT COALESCE(SUM(delta),0) AS n FROM points_ledger WHERE reader_id = ?',
    [readerId]
  );
  return row?.n ?? 0;
}

export function historyOf(readerId: string, limit = 20): LedgerEntry[] {
  return query<{
    id: number;
    delta: number;
    reason: string;
    ref_type: string | null;
    ref_id: string | null;
    created_at: string;
  }>(
    `SELECT id, delta, reason, ref_type, ref_id, created_at
     FROM points_ledger WHERE reader_id = ? ORDER BY id DESC LIMIT ?`,
    [readerId, limit]
  ).map((r) => ({
    id: r.id,
    delta: r.delta,
    reason: r.reason,
    refType: r.ref_type,
    refId: r.ref_id,
    createdAt: r.created_at
  }));
}

/**
 * 每日阅读奖励：每读完一章 +5，同一章同一天只给一次。
 * refId 用 `${bookId}:${chapterIdx}:${date}` 保证自然幂等。
 */
export function rewardChapterRead(readerId: string, bookId: string, chapterIdx: number): boolean {
  const day = new Date().toISOString().slice(0, 10);
  return earn({
    readerId,
    delta: 5,
    reason: 'chapter.read',
    refType: 'chapter',
    refId: `${bookId}:${chapterIdx}:${day}`
  });
}

/**
 * 游戏结算奖励：基础分 + 得分加成。
 *
 * 幂等键用客户端每局生成的 roundId —— 早前用 `Date.now()` 会导致同一局
 * 重复上报永远不去重，可无限刷分（Reviewer B2）。
 */
export function rewardGame(
  readerId: string,
  gameId: string,
  score: number,
  basePoints: number,
  roundId: string
): boolean {
  if (!roundId) return false;
  const bonus = Math.min(30, Math.floor(score / 100) * 2);
  return earn({
    readerId,
    delta: basePoints + bonus,
    reason: 'game.complete',
    refType: 'game',
    refId: `${gameId}:${roundId}`
  });
}
