import { ok, guard } from '@/lib/http';
import { listBooks } from '@/modules/reading/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return guard(async () => ok(listBooks()), { route: 'books' });
}
