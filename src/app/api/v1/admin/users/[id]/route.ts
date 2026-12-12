import { ok, fail, notFound, guard } from '@/lib/http';
import { z } from 'zod';
import { requirePermission } from '@/modules/auth/service';
import { findUserById, setUserRole, setUserStatus, deleteUserSessions } from '@/modules/auth/repository';
import { record as audit } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  role: z.enum(['user', 'editor', 'admin']).optional(),
  status: z.enum(['active', 'banned']).optional()
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return guard(async () => {
    const actor = requirePermission(req.headers.get('x-session-token'), 'user:manage');

    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fail('validation_error', undefined, undefined, parsed.error.flatten());

    const target = findUserById(id);
    if (!target) return notFound('用户不存在');

    // 防自锁：不能改自己的角色或封禁自己
    if (target.id === actor.id) {
      return fail('forbidden');
    }

    if (parsed.data.role) {
      setUserRole(id, parsed.data.role);
      audit({
        action: 'config.change',
        actor: `user:${actor.id}`,
        targetType: 'user',
        targetId: id,
        detail: { event: 'set_role', from: target.role, to: parsed.data.role }
      });
    }

    if (parsed.data.status) {
      setUserStatus(id, parsed.data.status);
      // 封禁时立即踢掉所有会话
      if (parsed.data.status === 'banned') deleteUserSessions(id);
      audit({
        action: parsed.data.status === 'banned' ? 'admin.login_failed' : 'config.change',
        actor: `user:${actor.id}`,
        targetType: 'user',
        targetId: id,
        result: parsed.data.status === 'banned' ? 'failed' : 'ok',
        detail: { event: 'set_status', to: parsed.data.status }
      });
    }

    const updated = findUserById(id)!;
    return ok({ id, role: updated.role, status: updated.status });
  }, { route: 'admin.users.update' });
}
