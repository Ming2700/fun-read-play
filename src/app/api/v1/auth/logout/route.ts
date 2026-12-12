import { ok, guard } from '@/lib/http';
import { logout } from '@/modules/auth/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  return guard(async () => {
    const token = req.headers.get('x-session-token');
    if (token) logout(token);
    return ok({ ok: true });
  }, { route: 'auth.logout' });
}
