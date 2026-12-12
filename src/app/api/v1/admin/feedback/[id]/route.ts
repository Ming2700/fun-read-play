import { ok, fail, notFound, guard } from '@/lib/http';
import { z } from 'zod';
import { requirePermission } from '@/modules/auth/service';
import { updateStatus } from '@/modules/feedback/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  status: z.enum(['open', 'reviewing', 'resolved', 'rejected']).optional(),
  reply: z.string().max(1000).optional()
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return guard(async () => {
    requirePermission(req.headers.get('x-session-token'), 'user:manage');
    const numId = Number(id);
    if (!Number.isInteger(numId) || numId <= 0) return fail('validation_error');

    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fail('validation_error', undefined, undefined, parsed.error.flatten());

    if (!updateStatus(numId, parsed.data)) return notFound('反馈不存在');
    return ok({ updated: true });
  }, { route: 'admin.feedback.update' });
}
