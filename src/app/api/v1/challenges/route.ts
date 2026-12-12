import { ok, fail, guard } from '@/lib/http';
import { flags } from '@/lib/flags';
import { ensureReader } from '@/modules/users/identity';
import { listToday } from '@/modules/challenges/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** 今日挑战（需 flag daily_challenge） */
export async function GET(req: Request) {
  return guard(async () => {
    if (!flags.isOn('daily_challenge')) return fail('not_found');

    const readerId = ensureReader(req.headers.get('x-reader-id'));
    const challenges = listToday(readerId);
    return ok({
      day: challenges[0]?.day ?? new Date().toISOString().slice(0, 10),
      challenges,
      completedCount: challenges.filter((c) => c.completed).length
    });
  }, { route: 'challenges.list' });
}
