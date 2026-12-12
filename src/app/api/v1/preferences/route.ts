import { ok, fail, guard } from '@/lib/http';
import { z } from 'zod';
import { readerFromRequest } from '@/modules/users/identity';
import { ALLOWED_KEYS, listPreferences, setPreferences } from '@/modules/preferences/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const putSchema = z
  .object({
    theme: z.enum(['light', 'sepia', 'dark']).optional(),
    fontSize: z.coerce.number().int().min(14).max(26).optional(),
    gameDifficulty: z.enum(['easy', 'normal', 'hard']).optional(),
    showHistoryPublic: z.enum(['0', '1']).optional()
  })
  .strict();

export async function GET(req: Request) {
  return guard(async () => {
    const readerId = readerFromRequest(req);
    if (!readerId) return fail('no_reader');
    return ok({ preferences: listPreferences(readerId), allowed: ALLOWED_KEYS });
  }, { route: 'preferences.get' });
}

export async function PUT(req: Request) {
  return guard(async () => {
    const readerId = readerFromRequest(req);
    if (!readerId) return fail('no_reader');

    const parsed = putSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fail('validation_error', undefined, undefined, parsed.error.flatten());

    const changed = setPreferences(readerId, parsed.data as Record<string, string>);
    return ok({ changed, preferences: listPreferences(readerId) });
  }, { route: 'preferences.set' });
}
