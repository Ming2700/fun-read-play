import { ok, fail, guard } from '@/lib/http';
import { readerFromRequest } from '@/modules/users/identity';
import { leaderboardOfGame, leaderboardOverall, rankOf } from '@/modules/leaderboard/repository';
import { flags } from '@/lib/flags';
import { listGameMetas } from '@/modules/games/registry';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 排行榜
 *
 * feature flag `leaderboard` 关闭时返回 404（未完成功能默认不暴露）。
 * 支持 ?game=2048 查单游戏，不带则查总分榜。
 */
export async function GET(req: Request) {
  return guard(async () => {
    if (!flags.isOn('leaderboard')) return fail('not_found');

    const url = new URL(req.url);
    const gameId = url.searchParams.get('game') ?? undefined;
    const limit = Math.min(Number(url.searchParams.get('limit') || 20), 100);

    if (gameId && !listGameMetas().some((g) => g.id === gameId)) {
      return fail('unknown_game');
    }

    const rows = gameId ? leaderboardOfGame(gameId, limit) : leaderboardOverall(limit);
    const readerId = readerFromRequest(req);
    const myRank = readerId ? rankOf(readerId, gameId) : null;

    return ok({ gameId: gameId ?? null, rows, myRank });
  }, { route: 'leaderboard' });
}
