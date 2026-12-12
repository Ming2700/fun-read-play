import { ok, fail, fromZod, guard } from '@/lib/http';
import { scoreInputSchema } from '@/lib/validation';
import { exec } from '@/lib/db';
import { readerFromRequest } from '@/modules/users/identity';
import { getGameMeta } from '@/modules/games/registry';
import { emit } from '@/lib/events/bus';
import { evaluate, collectStats } from '@/modules/achievements/registry';
import { rewardGame, balanceOf } from '@/modules/points/ledger';
import { trackEvent } from '@/lib/analytics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  return guard(async () => {
    const readerId = readerFromRequest(req);
    if (!readerId) return fail('缺少或非法的读者标识', 401, 'no_reader');

    const parsed = scoreInputSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fromZod(parsed.error);

    const { gameId, score, difficulty, roundId, meta } = parsed.data;
    const game = getGameMeta(gameId);
    if (!game) return fail('游戏不存在', 404, 'unknown_game');
    if (!roundId) return fail('缺少 roundId', 422, 'validation_error');

    const now = new Date().toISOString();
    exec(
      'INSERT INTO game_scores(reader_id, game_id, score, meta_json, created_at) VALUES (?, ?, ?, ?, ?)',
      [readerId, gameId, score, JSON.stringify({ difficulty, roundId, ...meta }), now]
    );

    emit({ type: 'game.completed', gameId, readerId, score });
    trackEvent('game.finish', { gameId, score, difficulty });

    const earned = rewardGame(readerId, gameId, score, game.basePoints, roundId);
    const unlocked = evaluate(readerId, collectStats(readerId));

    return ok({
      saved: true,
      earnedPoints: earned,
      balance: balanceOf(readerId),
      unlocked: unlocked.map((a) => ({ id: a.id, title: a.title, icon: a.icon }))
    });
  });
}
