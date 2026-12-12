import { ok, guard } from '@/lib/http';
import { publicOf, sessionUser } from '@/modules/auth/service';
import { userIdOfReader } from '@/modules/auth/repository';
import { ensureReader } from '@/modules/users/identity';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 当前身份：登录用户 + 匿名 reader 的绑定状态
 * 未登录时 user 为 null，匿名 reader 仍可用
 */
export async function GET(req: Request) {
  return guard(async () => {
    const token = req.headers.get('x-session-token');
    const user = sessionUser(token);
    const readerId = ensureReader(req.headers.get('x-reader-id'));
    const boundUserId = readerId ? userIdOfReader(readerId) : null;

    return ok({
      user: user ? publicOf(user) : null,
      readerId,
      bound: !!(user && boundUserId === user.id)
    });
  }, { route: 'auth.me' });
}
