import { ok, notFound, guard } from '@/lib/http';
import { getBook, listChapters } from '@/modules/reading/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return guard(async () => {
    const book = getBook(id);
    if (!book) return notFound('这本书不存在');
    return ok({ ...book, chapters: listChapters(id) });
  }, { route: 'books.detail' });
}
