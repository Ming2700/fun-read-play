/**
 * 成就注册表
 *
 * 机制：每条成就是「条件函数 + 元数据」，注册后由 evaluate() 统一求值。
 * 新增成就不改核心代码：在 achievements/defs.ts 里 push 一条即可。
 * 见 docs/EXTENSIBILITY.md#新增一个成就
 */
import { exec, query, queryOne } from '@/lib/db';
import { emit } from '@/lib/events/bus';
import { pushNotification } from '@/modules/notifications/repository';

export interface AchievementContext {
  readerId: string;
  stats: ReaderStats;
}

export interface ReaderStats {
  chaptersRead: number;
  gamesPlayed: number;
  bestScore: number;
  totalScore: number;
  points: number;
  booksStarted: number;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  icon: string;
  check: (ctx: AchievementContext) => boolean;
}

const defs = new Map<string, AchievementDefinition>();

export function registerAchievement(def: AchievementDefinition): void {
  if (defs.has(def.id)) throw new Error(`[achievements] 重复注册: ${def.id}`);
  defs.set(def.id, def);
}

export function listAchievements(): AchievementDefinition[] {
  return Array.from(defs.values());
}

export function getAchievement(id: string): AchievementDefinition | undefined {
  return defs.get(id);
}

export function unlockedIds(readerId: string): string[] {
  return query<{ achievement_id: string }>(
    'SELECT achievement_id FROM achievements_unlocked WHERE reader_id = ?',
    [readerId]
  ).map((r) => r.achievement_id);
}

function unlock(readerId: string, achievementId: string): boolean {
  const exists = queryOne<{ n: number }>(
    'SELECT COUNT(*) AS n FROM achievements_unlocked WHERE reader_id = ? AND achievement_id = ?',
    [readerId, achievementId]
  );
  if (exists && exists.n > 0) return false;
  exec('INSERT INTO achievements_unlocked(reader_id, achievement_id, unlocked_at) VALUES (?, ?, ?)', [
    readerId,
    achievementId,
    new Date().toISOString()
  ]);
  emit({ type: 'achievement.unlocked', achievementId, readerId });

  // 解锁即发站内通知（失败不影响解锁本身）
  try {
    const def = defs.get(achievementId);
    pushNotification({
      readerId,
      kind: 'achievement',
      title: `解锁成就：${def?.title ?? achievementId}`,
      body: def?.description,
      link: '/profile'
    });
  } catch {
    /* 通知失败不阻断 */
  }

  return true;
}

/** 求值并解锁；返回本次新解锁的成就 */
export function evaluate(readerId: string, stats: ReaderStats): AchievementDefinition[] {
  const ctx: AchievementContext = { readerId, stats };
  const already = new Set(unlockedIds(readerId));
  const newly: AchievementDefinition[] = [];

  for (const def of defs.values()) {
    if (already.has(def.id)) continue;
    if (!def.check(ctx)) continue;
    if (unlock(readerId, def.id)) newly.push(def);
  }
  return newly;
}

export function collectStats(readerId: string): ReaderStats {
  const chapters = queryOne<{ n: number }>(
    'SELECT COUNT(*) AS n FROM reading_progress WHERE reader_id = ?',
    [readerId]
  );
  const games = queryOne<{ n: number; best: number | null; total: number | null }>(
    'SELECT COUNT(*) AS n, MAX(score) AS best, SUM(score) AS total FROM game_scores WHERE reader_id = ?',
    [readerId]
  );
  const points = queryOne<{ n: number | null }>(
    'SELECT COALESCE(SUM(delta),0) AS n FROM points_ledger WHERE reader_id = ?',
    [readerId]
  );
  const books = queryOne<{ n: number }>(
    'SELECT COUNT(DISTINCT book_id) AS n FROM reading_progress WHERE reader_id = ?',
    [readerId]
  );
  return {
    chaptersRead: chapters?.n ?? 0,
    gamesPlayed: games?.n ?? 0,
    bestScore: games?.best ?? 0,
    totalScore: games?.total ?? 0,
    points: points?.n ?? 0,
    booksStarted: books?.n ?? 0
  };
}

// 注册内置成就（放在文件末尾，确保 registerAchievement 已定义）
import { achievementDefs } from './defs';
achievementDefs.forEach((def) => registerAchievement(def));
