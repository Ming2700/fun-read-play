'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { clientApi } from '@/lib/client/reader';

interface Hit {
  type: 'book' | 'chapter' | 'announcement';
  id: string;
  title: string;
  subtitle: string | null;
  link: string;
}

const TYPE_LABEL: Record<Hit['type'], string> = {
  book: '书籍',
  chapter: '章节',
  announcement: '公告'
};

function SearchInner() {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [input, setInput] = useState(params.get('q') ?? '');
  const [hits, setHits] = useState<Hit[] | null>(null);

  useEffect(() => {
    if (!q.trim()) {
      setHits(null);
      return;
    }
    setHits(null);
    clientApi.get<{ hits: Hit[] }>(`/api/v1/search?q=${encodeURIComponent(q)}`).then((r) => {
      setHits(r.ok ? r.data.hits : []);
    });
  }, [q]);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold">搜索</h1>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">书籍、章节标题、公告</p>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setQ(input);
        }}
        className="flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="输入书名、作者或章节名"
          className="flex-1 rounded-xl border border-[rgb(var(--line))] bg-[rgb(var(--surface))] px-3 py-2 text-sm"
        />
        <button className="rounded-xl bg-[rgb(var(--brand))] px-5 py-2 text-sm font-semibold text-white">
          搜索
        </button>
      </form>

      {hits === null && q && (
        <div className="py-8 text-center text-sm text-[rgb(var(--muted))]">搜索中…</div>
      )}

      {hits === null && !q && (
        <div className="rounded-2xl bg-[rgb(var(--surface))] px-4 py-10 text-center text-sm text-[rgb(var(--muted))]">
          输入关键词开始搜索
        </div>
      )}

      {hits && hits.length === 0 && (
        <div className="rounded-2xl bg-[rgb(var(--surface))] px-4 py-10 text-center">
          <div className="text-3xl" aria-hidden>
            🔍
          </div>
          <p className="mt-2 text-sm text-[rgb(var(--muted))]">没找到「{q}」</p>
          <p className="mt-1 text-xs text-[rgb(var(--muted))]">换个关键词试试，或去书架随便看看</p>
        </div>
      )}

      {hits && hits.length > 0 && (
        <div className="overflow-hidden rounded-2xl bg-[rgb(var(--surface))]">
          {hits.map((h) => (
            <Link
              key={`${h.type}-${h.id}`}
              href={h.link}
              className="flex items-center gap-3 border-b border-[rgb(var(--line))] px-4 py-2.5 last:border-0 hover:bg-[rgb(var(--canvas))]"
            >
              <span className="flex-none rounded bg-[rgb(var(--canvas))] px-1.5 py-0.5 text-[10px] text-[rgb(var(--muted))]">
                {TYPE_LABEL[h.type]}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm">{h.title}</span>
              {h.subtitle && (
                <span className="flex-none truncate text-xs text-[rgb(var(--muted))]">{h.subtitle}</span>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="py-10 text-center text-sm text-[rgb(var(--muted))]">加载中…</div>}>
      <SearchInner />
    </Suspense>
  );
}
