import { ok, guard } from '@/lib/http';
import { requirePermission } from '@/modules/auth/service';
import { query } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** 用户列表（需 user:manage，即 admin） */
export async function GET(req: Request) {
  return guard(async () => {
    requirePermission(req.headers.get('x-session-token'), 'user:manage');

    const rows = query<{
      id: string;
      username: string;
      display_name: string | null;
      role: string;
      status: string;
      created_at: string;
      last_login_at: string | null;
      bound_readers: number;
    }>(
      `SELECT u.id, u.username, u.display_name, u.role, u.status, u.created_at, u.last_login_at,
              (SELECT COUNT(*) FROM reader_bind r WHERE r.user_id = u.id) AS bound_readers
         FROM users u
        ORDER BY u.created_at DESC
        LIMIT 200`
    );

    return ok(
      rows.map((r) => ({
        id: r.id,
        username: r.username,
        displayName: r.display_name,
        role: r.role,
        status: r.status,
        createdAt: r.created_at,
        lastLoginAt: r.last_login_at,
        boundReaders: r.bound_readers
      }))
    );
  }, { route: 'admin.users.list' });
}
