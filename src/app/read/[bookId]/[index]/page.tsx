import { notFound } from 'next/navigation';
import { getBook, getChapter } from '@/modules/reading/repository';
import { Reader } from '@/components/reading/Reader';

export const dynamic = 'force-dynamic';

export default async function ChapterPage({
  params
}: {
  params: Promise<{ bookId: string; index: string }>;
}) {
  const { bookId, index } = await params;
  const idx = Number(index);
  if (!Number.isInteger(idx) || idx < 1) notFound();
  const book = getBook(bookId);
  if (!book) notFound();
  const chapter = getChapter(bookId, idx);
  if (!chapter) notFound();

  return (
    <Reader
      bookId={book.id}
      bookTitle={book.title}
      index={idx}
      total={book.chapterCount}
      title={chapter.title}
      content={chapter.content}
      prev={idx > 1 ? idx - 1 : null}
      next={idx < book.chapterCount ? idx + 1 : null}
    />
  );
}
