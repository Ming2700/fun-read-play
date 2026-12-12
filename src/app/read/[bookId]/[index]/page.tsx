import { notFound } from 'next/navigation';
import { getBook, getChapter } from '@/modules/reading/repository';
import Reader from '@/components/reading/Reader';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params
}: {
  params: Promise<{ bookId: string; index: string }>;
}) {
  const { bookId, index } = await params;
  const book = getBook(bookId);
  const chapter = getChapter(bookId, Number(index));
  if (!book || !chapter) return { title: '章节未找到' };
  const title = `${chapter.title} · ${book.title}`;
  const description = `${book.title}${chapter.title}在线读，${book.author}著。共 ${book.chapterCount} 回。`;
  return {
    title,
    description,
    openGraph: { title, description, type: 'article' },
    twitter: { card: 'summary', title, description }
  };
}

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
