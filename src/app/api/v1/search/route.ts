import { ok, guard, rateLimit } from '@/lib/http';
import { searchAll } from '@/modules/reading/search';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  return guard(async () => {
    const limited = rateLimit(req, 'read', 'search');
    if (limited) return limited;

    const url = new URL(req.url);
    const q = (url.searchParams.get('q') ?? '').slice(0, 64);
    const limit = Math.min(Number(url.searchParams.get('limit') || 20), 50);
    return ok({ query: q, hits: searchAll(q, limit) });
  }, { route: 'search' });
}
