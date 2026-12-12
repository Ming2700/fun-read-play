'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { clientApi } from '@/lib/client/reader';

interface NotificationItem {
  id: number;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  createdAt: string;
}

const KIND_ICON: Record<string, string> = {
  system: '🔔',
  achievement: '🏆',
  announce: '📢',
  reply: '💬'
};

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [unread, setUnread] = useState(0);

  const load = useCallback(async () => {
    const res = await clientApi.get<{ items: NotificationItem[]; unread: number }>(
      '/api/v1/notifications'
    );
    if (res.ok) {
      setItems(res.data.items);
      setUnread(res.data.unread);
    } else {
      setItems([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function markAll() {
    const res = await clientApi.post<{ unread: number }>('/api/v1/notifications', {});
    if (res.ok) {
      setUnread(res.data.unread);
      setItems((prev) => (prev ? prev.map((i) => ({ ...i, read: true })) : prev));
    }
  }

  async function markOne(id: number) {
    await clientApi.post('/api/v1/notifications', { id });
    setItems((prev) => (prev ? prev.map((i) => (i.id === id ? { ...i, read: true } : i)) : prev));
    setUnread((n) => Math.max(0, n - 1));
  }

  async function remove(id: number) {
    await clientApi.delete(`/api/v1/notifications?id=${id}`);
    setItems((prev) => (prev ? prev.filter((i) => i.id !== id) : prev));
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">通知</h1>
          <p className="mt-1 text-sm text-[rgb(var(--muted))]">
            {unread > 0 ? `${unread} 条未读` : '全部已读'}
          </p>
        </div>
        {unread > 0 && (
          <button
            onClick={markAll}
            className="rounded-full border border-[rgb(var(--line))] px-4 py-1.5 text-sm text-[rgb(var(--muted))]"
          >
            全部已读
          </button>
        )}
      </header>

      {items === null ? (
        <div className="rounded-2xl bg-[rgb(var(--surface))] px-4 py-8 text-center text-sm text-[rgb(var(--muted))]">
          加载中…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-[rgb(var(--surface))] px-4 py-10 text-center">
          <div className="text-3xl" aria-hidden>
            🔔
          </div>
          <p className="mt-2 text-sm text-[rgb(var(--muted))]">还没有通知</p>
          <p className="mt-1 text-xs text-[rgb(var(--muted))]">解锁成就会在这里提醒你</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl bg-[rgb(var(--surface))]">
          {items.map((n) => (
            <div
              key={n.id}
              className={`flex items-start gap-3 border-b border-[rgb(var(--line))] px-4 py-3 last:border-0 ${
                n.read ? '' : 'bg-[rgb(var(--brand))]/5'
              }`}
            >
              <span className="mt-0.5 text-lg" aria-hidden>
                {KIND_ICON[n.kind] ?? '🔔'}
              </span>
              <div className="min-w-0 flex-1">
                {n.link ? (
                  <Link
                    href={n.link}
                    onClick={() => void markOne(n.id)}
                    className="block text-sm font-medium hover:underline"
                  >
                    {n.title}
                  </Link>
                ) : (
                  <button
                    onClick={() => void markOne(n.id)}
                    className="block text-left text-sm font-medium"
                  >
                    {n.title}
                  </button>
                )}
                {n.body && <p className="mt-0.5 text-xs text-[rgb(var(--muted))]">{n.body}</p>}
                <p className="mt-1 text-[11px] text-[rgb(var(--muted))]">
                  {new Date(n.createdAt).toLocaleString('zh-CN', { hour12: false })}
                  {!n.read && <span className="ml-2 text-[rgb(var(--brand))]">未读</span>}
                </p>
              </div>
              <button
                onClick={() => void remove(n.id)}
                aria-label="删除通知"
                className="flex-none text-xs text-[rgb(var(--muted))] hover:text-[rgb(var(--brand))]"
              >
                删除
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
