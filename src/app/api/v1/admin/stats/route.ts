import { ok, guard } from '@/lib/http';
import { requirePermission } from '@/modules/auth/service';
import { queryOne } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** 后台仪表盘数据（需 stats:read） */
export async function GET(req: Request) {
  return guard(async () => {
    requirePermission(req.headers.get('x-session-token'), 'stats:read');

    const books = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM books');
    const chapters = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM chapters');
    const users = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM users');
    const readers = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM readers');
    const games = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM game_scores');
    const progress = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM reading_progress');
    const notifications = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM notifications');
    const favorites = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM favorites');
    const announcements = queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM announcements WHERE status='published'");
    const audits = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM audit_log');

    const recentUsers = queryOne<{ n: number }>(
      "SELECT COUNT(*) AS n FROM users WHERE created_at >= ?",
      [new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString()]
    );
    const recentGames = queryOne<{ n: number }>(
      'SELECT COUNT(*) AS n FROM game_scores WHERE created_at >= ?',
      [new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString()]
    );

    return ok({
      content: { books: books?.n ?? 0, chapters: chapters?.n ?? 0 },
      people: { users: users?.n ?? 0, readers: readers?.n ?? 0, recentUsers: recentUsers?.n ?? 0 },
      activity: {
        gameScores: games?.n ?? 0,
        recentGames: recentGames?.n ?? 0,
        readingProgress: progress?.n ?? 0,
        favorites: favorites?.n ?? 0,
        notifications: notifications?.n ?? 0
      },
      ops: { announcements: announcements?.n ?? 0, auditLogs: audits?.n ?? 0 }
    });
  }, { route: 'admin.stats' });
}
