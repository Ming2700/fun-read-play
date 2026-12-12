import { ok, guard } from '@/lib/http';
import { requirePermission } from '@/modules/auth/service';
import { countByStatus, listAll } from '@/modules/feedback/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** 反馈列表（需 user:manage） */
export async function GET(req: Request) {
  return guard(async () => {
    requirePermission(req.headers.get('x-session-token'), 'user:manage');
    const status = new URL(req.url).searchParams.get('status') ?? undefined;
    return ok({ items: listAll(100, status ?? undefined), counts: countByStatus() });
  }, { route: 'admin.feedback.list' });
}
