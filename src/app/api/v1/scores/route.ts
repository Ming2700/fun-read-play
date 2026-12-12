import { ok, fail, fromZod, guard, rateLimit } from '@/lib/http';
import { scoreInputSchema } from '@/lib/validation';
import { exec } from '@/lib/db';
import { readerFromRequest } from '@/modules/users/identity';
import { getGameMeta } from '@/modules/games/registry';
import { emit } from '@/lib/events/bus';
import { evaluate, collectStats } from '@/modules/achievements/registry';
import { rewardGame, balanceOf } from '@/modules/points/ledger';
import { trackEvent } from '@/lib/analytics';
import { logger } from '@/lib/logger';
import { checkScore } from '@/modules/games/score-guard';

import { query } from '@/lib/db';
import { listGameMetas } from '@/modules/games/registry';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 我的游戏记录：最近 20 局，含游戏标题
 * 与 POST 共用同一路径，GET 只读自己的数据
 */
export async function GET(req: Request) {
  return guard(async () => {
    const readerId = readerFromRequest(req);
    if (!readerId) return fail('no_reader');

    const rows = query<{
      id: number;
      game_id: string;
      score: number;
      meta_json: string | null;
      created_at: string;
    }>(
      `SELECT id, game_id, score, meta_json, created_at
         FROM game_scores
        WHERE reader_id = ?
        ORDER BY id DESC
        LIMIT 20`,
      [readerId]
    );

    const titles = new Map(listGameMetas().map((g) => [g.id, g.title]));
    return ok(
      rows.map((r) => ({
        id: r.id,
        gameId: r.game_id,
        gameTitle: titles.get(r.game_id) ?? r.game_id,
        score: r.score,
        meta: r.meta_json ? JSON.parse(r.meta_json) : null,
        createdAt: r.created_at
      }))
    );
  }, { route: 'scores.list' });
}

export async function POST(req: Request) {
  return guard(async () => {
    const limited = rateLimit(req, 'write', 'scores');
    if (limited) return limited;

    const readerId = readerFromRequest(req);
    if (!readerId) return fail('缺少或非法的读者标识', 401, 'no_reader');

    const parsed = scoreInputSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fromZod(parsed.error);

    const { gameId, score, difficulty, roundId, meta } = parsed.data;
    const game = getGameMeta(gameId);
    if (!game) return fail('游戏不存在', 404, 'unknown_game');
    if (!roundId) return fail('缺少 roundId', 422, 'validation_error');

    // 反作弊：分数需在理论上界内，异常记录打 suspicious 标记（不丢弃，供审计）
    const verdict = checkScore({ gameId, score, meta });

    const now = new Date().toISOString();
    exec(
      'INSERT INTO game_scores(reader_id, game_id, score, meta_json, created_at) VALUES (?, ?, ?, ?, ?)',
      [
        readerId,
        gameId,
        score,
        JSON.stringify({ difficulty, roundId, ...meta, ...(verdict.suspicious ? { suspicious: true, reason: verdict.reason } : {}) }),
        now
      ]
    );

    if (verdict.suspicious) {
      logger.child({ module: 'scores' }).warn('suspicious score', {
        readerId,
        gameId,
        score,
        reason: verdict.reason
      });
    }

    emit({ type: 'game.completed', gameId, readerId, score });
    trackEvent('game.finish', { gameId, score, difficulty });

    const earned = rewardGame(readerId, gameId, score, game.basePoints, roundId);
    const unlocked = evaluate(readerId, collectStats(readerId));

    return ok({
      saved: true,
      suspicious: verdict.suspicious,
      earnedPoints: earned,
      balance: balanceOf(readerId),
      unlocked: unlocked.map((a) => ({ id: a.id, title: a.title, icon: a.icon }))
    });
  });
}
