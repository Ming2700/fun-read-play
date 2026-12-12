import { ok, guard } from '@/lib/http';
import { listAchievements, unlockedIds, collectStats } from '@/modules/achievements/registry';
import { ensureReader } from '@/modules/users/identity';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  return guard(async () => {
    const readerId = ensureReader(req.headers.get('x-reader-id'));
    const unlocked = readerId ? new Set(unlockedIds(readerId)) : new Set<string>();
    return ok({
      achievements: listAchievements().map((a) => ({
        id: a.id,
        title: a.title,
        description: a.description,
        icon: a.icon,
        unlocked: unlocked.has(a.id)
      })),
      unlockedCount: unlocked.size,
      stats: readerId ? collectStats(readerId) : null
    });
  }, { route: 'achievements' });
}
