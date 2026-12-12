'use client';

import { useCallback, useEffect, useState } from 'react';
import { clientApi } from '@/lib/client/reader';

interface Item {
  id: number;
  readerId: string;
  kind: string;
  title: string;
  body: string;
  contact: string | null;
  status: string;
  reply: string | null;
  createdAt: string;
}

const STATUS = ['open', 'reviewing', 'resolved', 'rejected'] as const;
const LABEL: Record<string, string> = {
  open: '待处理',
  reviewing: '处理中',
  resolved: '已解决',
  rejected: '未采纳'
};

export default function AdminFeedbackPage() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState('');
  const [replying, setReplying] = useState<number | null>(null);
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const qs = filter ? `?status=${filter}` : '';
    const res = await clientApi.get<{ items: Item[]; counts: Record<string, number> }>(
      `/api/v1/admin/feedback${qs}`
    );
    if (res.ok) {
      setItems(res.data.items);
      setCounts(res.data.counts);
    } else {
      setError(res.error.message);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  async function patch(id: number, body: Record<string, string>) {
    await clientApi.patch(`/api/v1/admin/feedback/${id}`, body);
    setReplying(null);
    setReply('');
    await load();
  }

  if (error) {
    return <div className="rounded-2xl bg-[rgb(var(--surface))] p-6 text-sm text-[rgb(var(--brand))]">{error}</div>;
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold">反馈管理</h1>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">
          共 {(Object.values(counts) as number[]).reduce((a, b) => a + b, 0)} 条 · 待处理{' '}
          {counts.open ?? 0} 条
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setFilter('')}
          className={`rounded-full px-3 py-1 text-sm ${
            filter === '' ? 'bg-[rgb(var(--ink))] text-[rgb(var(--canvas))]' : 'border border-[rgb(var(--line))]'
          }`}
        >
          全部
        </button>
        {STATUS.map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`rounded-full px-3 py-1 text-sm ${
              filter === s ? 'bg-[rgb(var(--ink))] text-[rgb(var(--canvas))]' : 'border border-[rgb(var(--line))]'
            }`}
          >
            {LABEL[s]} {counts[s] ?? 0}
          </button>
        ))}
      </div>

      {items === null ? (
        <div className="py-8 text-center text-sm text-[rgb(var(--muted))]">加载中…</div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[rgb(var(--line))] px-4 py-8 text-center text-sm text-[rgb(var(--muted))]">
          没有反馈
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((it) => (
            <div key={it.id} className="rounded-2xl bg-[rgb(var(--surface))] p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{it.title}</span>
                <span className="rounded bg-[rgb(var(--canvas))] px-1.5 py-0.5 text-[10px] text-[rgb(var(--muted))]">
                  {it.kind}
                </span>
                <span className="ml-auto flex gap-2">
                  <select
                    value={it.status}
                    onChange={(e) => void patch(it.id, { status: e.target.value })}
                    className="rounded-lg border border-[rgb(var(--line))] bg-[rgb(var(--canvas))] px-2 py-0.5 text-xs"
                  >
                    {STATUS.map((s) => (
                      <option key={s} value={s}>
                        {LABEL[s]}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => {
                      setReplying(it.id);
                      setReply(it.reply ?? '');
                    }}
                    className="text-xs text-[rgb(var(--accent))]"
                  >
                    回复
                  </button>
                </span>
              </div>
              <p className="mt-1 text-xs text-[rgb(var(--muted))]">{it.body}</p>
              {it.contact && (
                <p className="mt-1 text-[11px] text-[rgb(var(--muted))]">联系：{it.contact}</p>
              )}
              {it.reply && (
                <p className="mt-2 rounded-xl bg-[rgb(var(--canvas))] px-3 py-2 text-xs">
                  <span className="text-[rgb(var(--muted))]">回复：</span>
                  {it.reply}
                </p>
              )}
              {replying === it.id && (
                <div className="mt-2 flex gap-2">
                  <input
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder="回复内容"
                    aria-label="回复内容"
                    className="flex-1 rounded-lg border border-[rgb(var(--line))] bg-[rgb(var(--canvas))] px-2 py-1 text-xs"
                  />
                  <button
                    onClick={() => void patch(it.id, { reply, status: 'resolved' })}
                    className="rounded-lg bg-[rgb(var(--brand))] px-3 py-1 text-xs text-white"
                  >
                    发送
                  </button>
                  <button onClick={() => setReplying(null)} className="text-xs text-[rgb(var(--muted))]">
                    取消
                  </button>
                </div>
              )}
              <p className="mt-1 text-[11px] text-[rgb(var(--muted))]">
                {it.readerId} · {new Date(it.createdAt).toLocaleString('zh-CN', { hour12: false })}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
