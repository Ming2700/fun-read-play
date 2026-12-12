import { ok, fail, guard, rateLimit } from '@/lib/http';
import { z } from 'zod';
import { readerFromRequest } from '@/modules/users/identity';
import { exec, query, queryOne, transaction } from '@/lib/db';
import { sessionUser } from '@/modules/auth/service';
import { record as audit } from '@/lib/audit';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  /** 必须显式传 true，防止误触 */
  confirm: z.literal(true),
  /** 登录用户必须重输用户名确认 */
  username: z.string().optional()
});

/**
 * 注销账号 / 清除匿名数据
 *
 * - 匿名：删除该 reader 的全部数据
 * - 登录：需传 username 二次确认，删除账号及其所有绑定的 reader 数据
 *
 * 不可恢复。审计日志保留（action=config.change, event=account_delete），
 * 但只记录 userId 与时间，不保留内容。
 */
export async function POST(req: Request) {
  return guard(async () => {
    const limited = rateLimit(req, 'write', 'delete');
    if (limited) return limited;

    const readerId = readerFromRequest(req);
    if (!readerId) return fail('no_reader');

    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fail('validation_error', undefined, undefined, parsed.error.flatten());

    const user = sessionUser(req.headers.get('x-session-token'));

    if (user) {
      if (parsed.data.username !== user.username) {
        return fail('validation_error', undefined, undefined, {
          username: ['用户名不匹配，无法注销']
        });
      }
    }

    // 收集要清理的 readerId：当前 + 该账号绑定的全部
    const readers = new Set<string>([readerId]);
    if (user) {
      for (const r of query<{ reader_id: string }>(
        'SELECT reader_id FROM reader_bind WHERE user_id = ?',
        [user.id]
      )) {
        readers.add(r.reader_id);
      }
    }

    const counts: Record<string, number> = {};

    transaction(() => {
      for (const rid of readers) {
        const tables = [
          'reading_progress',
          'game_scores',
          'points_ledger',
          'achievements_unlocked',
          'favorites',
          'bookmarks',
          'notifications',
          'preferences',
          'feedback',
          'reader_bind'
        ];
        for (const t of tables) {
          const row = queryOne<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t} WHERE reader_id = ?`, [rid]);
          counts[t] = (counts[t] ?? 0) + (row?.n ?? 0);
          exec(`DELETE FROM ${t} WHERE reader_id = ?`, [rid]);
        }
        exec('DELETE FROM readers WHERE id = ?', [rid]);
      }

      if (user) {
        exec('DELETE FROM sessions WHERE user_id = ?', [user.id]);
        exec('DELETE FROM users WHERE id = ?', [user.id]);
      }
    });

    audit({
      action: 'config.change',
      actor: user ? `user:${user.id}` : `reader:${readerId}`,
      targetType: user ? 'user' : 'reader',
      targetId: user ? user.id : readerId,
      detail: { event: 'account_delete', readers: readers.size, counts }
    });

    logger.child({ module: 'account' }).info('account deleted', {
      hasAccount: !!user,
      readers: readers.size
    });

    return ok({ deleted: true, readers: readers.size, counts });
  }, { route: 'me.delete' });
}
