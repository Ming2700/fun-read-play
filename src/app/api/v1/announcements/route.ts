import { ok, fail, guard } from '@/lib/http';
import { z } from 'zod';
import { create, listAll, listPublished } from '@/modules/announcements/repository';
import { requirePermission } from '@/modules/auth/service';
import { record as audit } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const createSchema = z.object({
  title: z.string().min(1).max(120),
  body: z.string().min(1).max(5000),
  pinned: z.boolean().optional(),
  publish: z.boolean().optional()
});

/** 前台只读已发布；带 ?all=1 且具 content:write 权限时返回全部（管理端） */
export async function GET(req: Request) {
  return guard(async () => {
    const url = new URL(req.url);
    if (url.searchParams.get('all') === '1') {
      requirePermission(req.headers.get('x-session-token'), 'content:write');
      return ok(listAll());
    }
    return ok(listPublished());
  }, { route: 'announcements.list' });
}

export async function POST(req: Request) {
  return guard(async () => {
    const user = requirePermission(req.headers.get('x-session-token'), 'content:write');
    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fail('validation_error', undefined, undefined, parsed.error.flatten());

    const id = create(parsed.data);
    audit({
      action: 'config.change',
      actor: `user:${user.id}`,
      targetType: 'announcement',
      targetId: String(id),
      detail: { event: 'create', title: parsed.data.title }
    });
    return ok({ id });
  }, { route: 'announcements.create' });
}
