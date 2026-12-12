/**
 * 排行榜
 *
 * 排序规则：每个玩家取最高分，再按分数倒序。
 * 只收录未被标记 suspicious 的记录。
 */
import { query } from '@/lib/db';

export interface LeaderboardRow {
  rank: number;
  readerId: string;
  displayName: string | null;
  score: number;
  achievedAt: string;
}

interface Raw {
  reader_id: string;
  best: number;
  at: string;
  nickname: string | null;
  display_name: string | null;
}

/** 单个游戏的排行榜（取每人最高分） */
export function leaderboardOfGame(gameId: string, limit = 20): LeaderboardRow[] {
  const rows = query<Raw>(
    `SELECT g.reader_id, g.best, g.at, NULL AS nickname, NULL AS display_name
       FROM (
         SELECT reader_id, MAX(score) AS best, MAX(created_at) AS at
           FROM game_scores
          WHERE game_id = ?
            AND (meta_json IS NULL OR json_extract(meta_json, '$.suspicious') IS NOT 1)
          GROUP BY reader_id
       ) g
       ORDER BY g.best DESC
       LIMIT ?`,
    [gameId, limit]
  );

  return rows.map((r, i) => ({
    rank: i + 1,
    readerId: r.reader_id,
    displayName: null,
    score: r.best,
    achievedAt: r.at
  }));
}

/** 总分榜：所有游戏分数之和 */
export function leaderboardOverall(limit = 20): LeaderboardRow[] {
  const rows = query<Raw>(
    `SELECT t.reader_id, t.best, t.at, NULL AS nickname, NULL AS display_name
       FROM (
         SELECT reader_id, SUM(score) AS best, MAX(created_at) AS at
           FROM game_scores
          WHERE (meta_json IS NULL OR json_extract(meta_json, '$.suspicious') IS NOT 1)
          GROUP BY reader_id
       ) t
       ORDER BY t.best DESC
       LIMIT ?`,
    [limit]
  );

  return rows.map((r, i) => ({
    rank: i + 1,
    readerId: r.reader_id,
    displayName: r.display_name,
    score: r.best,
    achievedAt: r.at
  }));
}

/** 某人的排名（自己看自己在第几） */
export function rankOf(readerId: string, gameId?: string): number | null {
  const rows = gameId
    ? query<{ reader_id: string; best: number }>(
        `SELECT reader_id, MAX(score) AS best FROM game_scores
          WHERE game_id = ? AND (meta_json IS NULL OR json_extract(meta_json,'$.suspicious') IS NOT 1)
          GROUP BY reader_id ORDER BY best DESC`,
        [gameId]
      )
    : query<{ reader_id: string; best: number }>(
        `SELECT reader_id, SUM(score) AS best FROM game_scores
          WHERE (meta_json IS NULL OR json_extract(meta_json,'$.suspicious') IS NOT 1)
          GROUP BY reader_id ORDER BY best DESC`
      );

  const idx = rows.findIndex((r) => r.reader_id === readerId);
  return idx >= 0 ? idx + 1 : null;
}
