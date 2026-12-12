import { NextResponse } from 'next/server';
import { fail, guard, rateLimit } from '@/lib/http';
import { readerFromRequest } from '@/modules/users/identity';
import { query } from '@/lib/db';
import { publicOf, sessionUser } from '@/modules/auth/service';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 数据导出：返回当前身份的全部个人数据（JSON 下载）
 *
 * 包含：账号信息、阅读进度、游戏记录、积分流水、成就、收藏、书签、
 *       通知、偏好、反馈
 * 不含：他人数据、系统内部数据
 */
export async function GET(req: Request) {
  return guard(async () => {
    const limited = rateLimit(req, 'write', 'export');
    if (limited) return limited;

    const readerId = readerFromRequest(req);
    if (!readerId) return fail('no_reader');

    const user = sessionUser(req.headers.get('x-session-token'));

    const payload = {
      exportedAt: new Date().toISOString(),
      readerId,
      account: user ? publicOf(user) : null,
      readingProgress: query('SELECT book_id, chapter_idx, percent, updated_at FROM reading_progress WHERE reader_id = ?', [readerId]),
      gameScores: query('SELECT game_id, score, meta_json, created_at FROM game_scores WHERE reader_id = ? ORDER BY id DESC', [readerId]),
      points: query('SELECT delta, reason, ref_type, ref_id, created_at FROM points_ledger WHERE reader_id = ? ORDER BY id', [readerId]),
      achievements: query('SELECT achievement_id, unlocked_at FROM achievements_unlocked WHERE reader_id = ?', [readerId]),
      favorites: query('SELECT book_id, created_at FROM favorites WHERE reader_id = ?', [readerId]),
      bookmarks: query('SELECT book_id, chapter_idx, note, created_at FROM bookmarks WHERE reader_id = ?', [readerId]),
      notifications: query('SELECT kind, title, body, read_at, created_at FROM notifications WHERE reader_id = ?', [readerId]),
      preferences: query('SELECT key, value, updated_at FROM preferences WHERE reader_id = ?', [readerId]),
      feedback: query('SELECT kind, title, body, status, reply, created_at FROM feedback WHERE reader_id = ?', [readerId])
    };

    logger.child({ module: 'export' }).info('data exported', { readerId, hasAccount: !!user });

    const filename = `fun-read-play-${new Date().toISOString().slice(0, 10)}.json`;
    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store'
      }
    });
  }, { route: 'me.export' });
}
