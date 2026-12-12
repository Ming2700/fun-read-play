import { ok, notFound, fail, guard } from '@/lib/http';
import { getBook, getChapter } from '@/modules/reading/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; index: string }> }
) {
  const { id, index } = await params;
  return guard(async () => {
    const idx = Number(index);
    if (!Number.isInteger(idx) || idx < 1) return fail('章节序号不合法', 422, 'bad_index');
    const book = getBook(id);
    if (!book) return notFound('这本书不存在');
    const chapter = getChapter(id, idx);
    if (!chapter) return notFound('这一章不存在');
    return ok({
      bookId: id,
      ...chapter,
      prev: idx > 1 ? idx - 1 : null,
      next: idx < book.chapterCount ? idx + 1 : null,
      total: book.chapterCount
    });
  }, { route: 'books.chapter' });
}
