import Link from 'next/link';
import { listBooks } from '@/modules/reading/repository';

export const dynamic = 'force-dynamic';

export default function ShelfPage() {
  const books = listBooks();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">书架</h1>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">
          收录公有领域的中国古典小说全文，逐回校对。
        </p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        {books.map((b) => (
          <Link key={b.id} href={`/read/${b.id}`}
            className="rounded-3xl bg-[rgb(var(--surface))] p-5 shadow-sm transition-transform hover:-translate-y-0.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{b.title}</h2>
                <p className="text-sm text-[rgb(var(--muted))]">{b.author} · {b.dynasty}</p>
              </div>
              <span className="rounded-full bg-[rgb(var(--canvas))] px-2.5 py-1 text-[11px] text-[rgb(var(--muted))]">
                {b.chapterCount} 回
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[rgb(var(--muted))]">{b.description}</p>
            <p className="mt-3 text-xs text-[rgb(var(--muted))]">
              {b.charCount.toLocaleString()} 字 · {b.source.license}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
