import { ok, fail, fromZod, guard } from '@/lib/http';
import { z } from 'zod';
import { flags } from '@/lib/flags';
import { ensureReader } from '@/modules/users/identity';
import { reportProgress } from '@/modules/challenges/repository';
import { earn } from '@/modules/points/ledger';
import { evaluate, collectStats } from '@/modules/achievements/registry';
import { emit } from '@/lib/events/bus';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ value: z.coerce.number().int().min(0).max(10_000_000) });

/** 上报挑战进度；达标即发积分（幂等键含 challenge id + 日期） */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return guard(async () => {
    if (!flags.isOn('daily_challenge')) return fail('not_found');

    const readerId = ensureReader(req.headers.get('x-reader-id'));
    if (!readerId) return fail('no_reader');

    const challengeId = Number(id);
    if (!Number.isInteger(challengeId) || challengeId <= 0) return fail('validation_error');

    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fromZod(parsed.error);

    const { completedNow, challenge } = reportProgress({
      readerId,
      challengeId,
      value: parsed.data.value
    });
    if (!challenge) return fail('not_found');

    let earned = 0;
    if (completedNow) {
      earn({
        readerId,
        delta: challenge.reward,
        reason: 'challenge.complete',
        refType: 'challenge',
        refId: `${challenge.id}:${challenge.day}`
      });
      earned = challenge.reward;
      emit({ type: 'points.changed', readerId, delta: earned, reason: 'challenge.complete', balance: 0 });
    }

    const unlocked = evaluate(readerId, collectStats(readerId));
    return ok({
      completedNow,
      earned,
      unlocked: unlocked.map((a) => ({ id: a.id, title: a.title, icon: a.icon }))
    });
  }, { route: 'challenges.progress' });
}
