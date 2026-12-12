'use client';

import { useEffect, useState } from 'react';
import { clientApi } from '@/lib/client/reader';

export function BookmarkButton({
  bookId,
  chapterIdx
}: {
  bookId: string;
  chapterIdx: number;
}) {
  const [markId, setMarkId] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    clientApi
      .get<{ id: number; chapterIdx: number }[]>(`/api/v1/bookmarks?bookId=${encodeURIComponent(bookId)}`)
      .then((r) => {
        if (r.ok) {
          const hit = r.data.find((b) => b.chapterIdx === chapterIdx);
          setMarkId(hit ? hit.id : null);
        }
        setLoaded(true);
      });
  }, [bookId, chapterIdx]);

  async function toggle() {
    if (busy || !loaded) return;
    setBusy(true);
    const res = markId
      ? await clientApi.delete<{ removed: boolean }>(`/api/v1/bookmarks?id=${markId}`)
      : await clientApi.post<{ added: boolean }>('/api/v1/bookmarks', { bookId, chapterIdx });
    setBusy(false);

    if (!res.ok) {
      setToast(res.error.message);
    } else if (markId) {
      setMarkId(null);
      setToast('已移除书签');
    } else {
      const list = await clientApi.get<{ id: number; chapterIdx: number }[]>(
        `/api/v1/bookmarks?bookId=${encodeURIComponent(bookId)}`
      );
      if (list.ok) {
        const hit = list.data.find((b) => b.chapterIdx === chapterIdx);
        setMarkId(hit ? hit.id : null);
      }
      setToast('已加书签');
    }
    setTimeout(() => setToast(''), 2000);
  }

  if (!loaded) return null;

  return (
    <span className="inline-flex items-center gap-2">
      <button
        onClick={toggle}
        disabled={busy}
        aria-pressed={!!markId}
        className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
          markId
            ? 'bg-[rgb(var(--accent))]/15 text-[rgb(var(--accent))]'
            : 'border border-[rgb(var(--line))] text-[rgb(var(--muted))]'
        }`}
      >
        {markId ? '🔖 已加书签' : '🔖 加书签'}
      </button>
      {toast && <span role="status" className="text-xs text-[rgb(var(--muted))]">{toast}</span>}
    </span>
  );
}
