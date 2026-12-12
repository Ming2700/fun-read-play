/**
 * 分数合理性校验（反作弊第一道）
 *
 * 客户端上报的分数不可信。这里用「单局理论最大值」做上界：
 * - 2048：单局理论最高分取决于能合并出的最大方块；用保守上界 10 万分（实测玩家远低于此）
 * - snake：每吃一个食物 10 分，格子数 × 10 × 3（允许绕圈吃），上限 5400（18×18 盘）
 * - memory：满分 1000
 *
 * 超出上界不直接丢弃（可能是新玩法），而是标记 suspicious 并记审计，
 * 排行榜默认只收录 non-suspicious 记录。
 */
import type { GameMeta } from './types';

export interface ScoreCheck {
  ok: boolean;
  reason?: string;
  suspicious: boolean;
}

const HARD_LIMITS: Record<string, number> = {
  '2048': 100_000,
  snake: 5_400,
  memory: 1_000
};

/** 单局最短耗时（秒）：低于此值视为异常（脚本刷分通常极快） */
const MIN_DURATION_SEC: Record<string, number> = {
  '2048': 10,
  snake: 5,
  memory: 8
};

export function checkScore(input: {
  gameId: string;
  score: number;
  durationSec?: number;
  meta?: Record<string, unknown>;
}): ScoreCheck {
  const limit = HARD_LIMITS[input.gameId];
  if (limit === undefined) {
    return { ok: false, suspicious: true, reason: '未知游戏' };
  }
  if (input.score < 0) {
    return { ok: false, suspicious: true, reason: '分数为负' };
  }
  if (input.score > limit) {
    return {
      ok: false,
      suspicious: true,
      reason: `超出理论上界 ${limit}（上报 ${input.score}）`
    };
  }

  // 耗时校验：仅在客户端提供时检查
  const minDur = MIN_DURATION_SEC[input.gameId];
  if (minDur && typeof input.durationSec === 'number' && input.durationSec < minDur) {
    return {
      ok: false,
      suspicious: true,
      reason: `耗时过短（${input.durationSec}s < ${minDur}s）`
    };
  }

  return { ok: true, suspicious: false };
}

export function limitOf(gameId: string): number | undefined {
  return HARD_LIMITS[gameId];
}

export function limitsOf(meta: GameMeta | undefined): number | undefined {
  return meta ? HARD_LIMITS[meta.id] : undefined;
}
