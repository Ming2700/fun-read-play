'use client';

import { useEffect, useState } from 'react';
import { clientApi } from '@/lib/client/reader';

export function FavoriteButton({ bookId }: { bookId: string }) {
  const [fav, setFav] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    clientApi.get<{ favorite: boolean }>(`/api/v1/favorites?bookId=${encodeURIComponent(bookId)}`).then((r) => {
      setFav(r.ok ? r.data.favorite : false);
    });
  }, [bookId]);

  async function toggle() {
    if (busy || fav === null) return;
    setBusy(true);
    const res = fav
      ? await clientApi.delete<{ removed: boolean }>(`/api/v1/favorites?bookId=${encodeURIComponent(bookId)}`)
      : await clientApi.post<{ added: boolean }>('/api/v1/favorites', { bookId });
    setBusy(false);

    if (!res.ok) {
      setToast(res.error.message);
      setTimeout(() => setToast(''), 2500);
      return;
    }
    setFav(!fav);
    setToast(fav ? '已取消收藏' : '已加入收藏');
    setTimeout(() => setToast(''), 2000);
  }

  if (fav === null) return null;

  return (
    <span className="inline-flex items-center gap-2">
      <button
        onClick={toggle}
        disabled={busy}
        aria-pressed={fav}
        className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
          fav
            ? 'bg-[rgb(var(--brand))]/15 text-[rgb(var(--brand))]'
            : 'bg-[rgb(var(--brand))] text-white'
        }`}
      >
        {fav ? '★ 已收藏' : '☆ 收藏'}
      </button>
      {toast && (
        <span role="status" className="text-xs text-[rgb(var(--muted))]">
          {toast}
        </span>
      )}
    </span>
  );
}
