import { ok, fail, guard } from '@/lib/http';
import { bindAnonymous, sessionUser } from '@/modules/auth/service';
import { ensureReader } from '@/modules/users/identity';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 把当前匿名 reader 绑定到登录账号
 * 绑定后历史阅读进度、积分、成就自动归属该账号（数据本身不动，只加关联）
 */
export async function POST(req: Request) {
  return guard(async () => {
    const user = sessionUser(req.headers.get('x-session-token'));
    if (!user) return fail('no_reader');

    const readerId = ensureReader(req.headers.get('x-reader-id'));
    if (!readerId) return fail('no_reader');

    const okBind = bindAnonymous(readerId, user.id);
    return ok({ bound: okBind, readerId, userId: user.id });
  }, { route: 'auth.bind' });
}
