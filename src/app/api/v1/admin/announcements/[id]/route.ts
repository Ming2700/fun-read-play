import { ok, fail, notFound, guard } from '@/lib/http';
import { z } from 'zod';
import { requirePermission } from '@/modules/auth/service';
import { getById, remove, update } from '@/modules/announcements/repository';
import { record as audit } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  body: z.string().min(1).max(5000).optional(),
  pinned: z.boolean().optional(),
  status: z.enum(['draft', 'published', 'archived']).optional()
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return guard(async () => {
    const user = requirePermission(req.headers.get('x-session-token'), 'content:write');
    const numId = Number(id);
    if (!Number.isInteger(numId) || numId <= 0) return fail('validation_error');

    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fail('validation_error', undefined, undefined, parsed.error.flatten());

    const existing = getById(numId);
    if (!existing) return notFound('公告不存在');

    update(numId, parsed.data);
    audit({
      action: 'config.change',
      actor: `user:${user.id}`,
      targetType: 'announcement',
      targetId: String(numId),
      detail: { event: 'update', fields: Object.keys(parsed.data) }
    });

    return ok(getById(numId));
  }, { route: 'admin.announcements.update' });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return guard(async () => {
    const user = requirePermission(req.headers.get('x-session-token'), 'content:write');
    const numId = Number(id);
    if (!Number.isInteger(numId) || numId <= 0) return fail('validation_error');

    const existing = getById(numId);
    if (!existing) return notFound('公告不存在');

    remove(numId);
    audit({
      action: 'config.change',
      actor: `user:${user.id}`,
      targetType: 'announcement',
      targetId: String(numId),
      detail: { event: 'delete', title: existing.title }
    });

    return ok({ deleted: true });
  }, { route: 'admin.announcements.delete' });
}
