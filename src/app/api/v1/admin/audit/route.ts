import { ok, guard } from '@/lib/http';
import { requirePermission } from '@/modules/auth/service';
import { recent } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 审计日志查询（需 audit:read 权限，即 admin）
 *
 * 这是后台的第一个只读接口，验证 RBAC 链路：
 * 无会话 → 401，有会话但权限不足 → 403，admin → 200
 */
export async function GET(req: Request) {
  return guard(async () => {
    requirePermission(req.headers.get('x-session-token'), 'audit:read');

    const url = new URL(req.url);
    const limit = Math.min(Number(url.searchParams.get('limit') || 50), 200);
    const action = url.searchParams.get('action') || undefined;

    return ok({ items: recent(limit, action as never) });
  }, { route: 'admin.audit' });
}
