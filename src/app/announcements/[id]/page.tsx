import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getById } from '@/modules/announcements/repository';
import { ArticleJsonLd } from '@/components/SeoJsonLd';

export const dynamic = 'force-dynamic';

export default async function AnnouncementDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) notFound();

  const item = getById(numId);
  if (!item || item.status !== 'published') notFound();

  return (
    <article className="mx-auto max-w-2xl space-y-4">
      <ArticleJsonLd
        title={item.title}
        body={item.body}
        url={`${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/announcements/${item.id}`}
        publishedAt={item.publishedAt}
      />
      <nav className="text-sm text-[rgb(var(--muted))]">
        <Link href="/announcements" className="hover:underline">
          公告
        </Link>
        <span className="px-1.5">/</span>
        <span className="truncate">{item.title}</span>
      </nav>

      <header>
        <h1 className="text-2xl font-bold">{item.title}</h1>
        <p className="mt-1 text-xs text-[rgb(var(--muted))]">
          {new Date(item.publishedAt ?? item.createdAt).toLocaleString('zh-CN', { hour12: false })}
        </p>
      </header>

      <div className="whitespace-pre-wrap rounded-3xl bg-[rgb(var(--surface))] px-5 py-6 text-[15px] leading-relaxed">
        {item.body}
      </div>
    </article>
  );
}
