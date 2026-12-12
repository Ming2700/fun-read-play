import { ok, fail, guard } from '@/lib/http';
import { readerFromRequest } from '@/modules/users/identity';
import { balanceOf, historyOf } from '@/modules/points/ledger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  return guard(async () => {
    const readerId = readerFromRequest(req);
    if (!readerId) return fail('缺少或非法的读者标识', 401, 'no_reader');
    return ok({ balance: balanceOf(readerId), history: historyOf(readerId, 20) });
  }, { route: 'points' });
}
