import { ok, fromZod, guard, rateLimit } from '@/lib/http';
import { z } from 'zod';
import { login } from '@/modules/auth/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  username: z.string().min(3).max(64),
  password: z.string().min(1).max(128)
});

export async function POST(req: Request) {
  return guard(async () => {
    const limited = rateLimit(req, 'write', 'login');
    if (limited) return limited;

    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fromZod(parsed.error);

    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || undefined;
    const userAgent = req.headers.get('user-agent') ?? undefined;
    return ok(login({ ...parsed.data, ip, userAgent }));
  }, { route: 'auth.login' });
}
