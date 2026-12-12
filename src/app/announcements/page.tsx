import Link from 'next/link';
import { listPublished } from '@/modules/announcements/repository';

export const dynamic = 'force-dynamic';

export default function AnnouncementsPage() {
  const items = listPublished(50);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold">公告</h1>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">站点更新与重要说明</p>
      </header>

      {items.length === 0 ? (
        <div className="rounded-2xl bg-[rgb(var(--surface))] px-4 py-10 text-center">
          <div className="text-3xl" aria-hidden>
            📢
          </div>
          <p className="mt-2 text-sm text-[rgb(var(--muted))]">还没有公告</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl bg-[rgb(var(--surface))]">
          {items.map((a) => (
            <Link
              key={a.id}
              href={`/announcements/${a.id}`}
              className="block border-b border-[rgb(var(--line))] px-4 py-3 last:border-0 hover:bg-[rgb(var(--canvas))]"
            >
              <div className="flex items-center gap-2">
                {a.pinned && (
                  <span className="rounded bg-[rgb(var(--brand))]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[rgb(var(--brand))]">
                    置顶
                  </span>
                )}
                <span className="font-medium">{a.title}</span>
              </div>
              <p className="mt-1 line-clamp-2 text-xs text-[rgb(var(--muted))]">{a.body}</p>
              <p className="mt-1 text-[11px] text-[rgb(var(--muted))]">
                {new Date(a.publishedAt ?? a.createdAt).toLocaleDateString('zh-CN')}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
