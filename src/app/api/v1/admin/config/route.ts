import { ok, guard } from '@/lib/http';
import { requirePermission } from '@/modules/auth/service';
import { describeConfig } from '@/lib/config';
import { flags } from '@/lib/flags';
import { AUTH_LIMITS } from '@/modules/auth/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 配置与开关的只读视图（需 audit:read，即 admin）
 *
 * 安全：describeConfig 只返回「键名 + 是否存在」，不返回任何值；
 * 敏感项标记 sensitive 供前端高亮。
 */
export async function GET(req: Request) {
  return guard(async () => {
    requirePermission(req.headers.get('x-session-token'), 'audit:read');

    const cfg = describeConfig();
    return ok({
      environment: cfg.environment,
      ok: cfg.ok,
      entries: cfg.entries,
      issues: cfg.issues,
      flags: flags.all(),
      limits: {
        sessionDays: AUTH_LIMITS.SESSION_DAYS,
        lockWindowMs: AUTH_LIMITS.LOCK_WINDOW_MS,
        lockThreshold: AUTH_LIMITS.LOCK_THRESHOLD
      }
    });
  }, { route: 'admin.config' });
}
