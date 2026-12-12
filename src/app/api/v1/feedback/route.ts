import { ok, fail, fromZod, guard, rateLimit } from '@/lib/http';
import { z } from 'zod';
import { flags } from '@/lib/flags';
import { readerFromRequest } from '@/modules/users/identity';
import { create, listMine } from '@/modules/feedback/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  kind: z.enum(['bug', 'feature', 'content', 'other']).default('other'),
  title: z.string().min(4).max(120),
  body: z.string().min(10).max(2000),
  contact: z.string().max(120).optional()
});

/** 提交反馈（flag comments 控制） */
export async function POST(req: Request) {
  return guard(async () => {
    const limited = rateLimit(req, 'write', 'feedback');
    if (limited) return limited;

    if (!flags.isOn('comments')) return fail('not_found');

    const readerId = readerFromRequest(req);
    if (!readerId) return fail('no_reader');

    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fromZod(parsed.error);

    const id = create({ readerId, ...parsed.data });
    return ok({ id });
  }, { route: 'feedback.create' });
}

/** 我提交的反馈 */
export async function GET(req: Request) {
  return guard(async () => {
    if (!flags.isOn('comments')) return fail('not_found');

    const readerId = readerFromRequest(req);
    if (!readerId) return fail('no_reader');
    return ok(listMine(readerId));
  }, { route: 'feedback.mine' });
}
