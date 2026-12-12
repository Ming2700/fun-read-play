import { ok } from '@/lib/http';
import { queryOne } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const books = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM books');
  const chapters = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM chapters');
  return ok({
    status: 'ok',
    uptime: Math.round(process.uptime()),
    books: books?.n ?? 0,
    chapters: chapters?.n ?? 0,
    time: new Date().toISOString()
  });
}
