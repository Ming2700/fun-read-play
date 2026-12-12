import { ok, notFound, guard } from '@/lib/http';
import { verifyBook } from '@/modules/reading/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return guard(async () => {
    const report = verifyBook(id);
    if (!report) return notFound('这本书不存在');
    return ok(report);
  }, { route: 'books.verify' });
}
