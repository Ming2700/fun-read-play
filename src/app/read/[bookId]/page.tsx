import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getBook, listChapters } from '@/modules/reading/repository';
import { FavoriteButton } from '@/components/library/FavoriteButton';

export const dynamic = 'force-dynamic';

export default async function TocPage({ params }: { params: Promise<{ bookId: string }> }) {
  const { bookId } = await params;
  const book = getBook(bookId);
  if (!book) notFound();
  const chapters = listChapters(bookId);

  return (
    <div className="space-y-6">
      <nav className="text-sm text-[rgb(var(--muted))]">
        <Link href="/read" className="hover:underline">书架</Link>
        <span className="px-1.5">/</span>
        <span>{book.title}</span>
      </nav>
      <header>
        <h1 className="text-2xl font-bold">{book.title}</h1>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">
          {book.author} · {book.dynasty} · 共 {book.chapterCount} 回 · {book.charCount.toLocaleString()} 字
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[rgb(var(--muted))]">{book.description}</p>
        <div className="mt-3">
          <FavoriteButton bookId={book.id} />
        </div>
      </header>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {chapters.map((c) => (
          <Link key={c.index} href={`/read/${book.id}/${c.index}`}
            className="flex items-center justify-between rounded-xl px-3 py-2 text-sm hover:bg-[rgb(var(--surface))]">
            <span className="truncate">{c.title}</span>
            <span className="ml-2 flex-none text-xs text-[rgb(var(--muted))] tabular-nums">
              {c.charCount.toLocaleString()} 字
            </span>
          </Link>
        ))}
      </div>
      <div className="rounded-2xl bg-[rgb(var(--surface))] p-4 text-xs leading-relaxed text-[rgb(var(--muted))]">
        <p>来源：{book.source.note}（{book.source.origin}）</p>
        <p className="mt-1">许可：{book.source.license} — {book.source.licenseNote}</p>
      </div>
    </div>
  );
}
