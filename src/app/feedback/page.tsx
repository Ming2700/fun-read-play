'use client';

import { useCallback, useEffect, useState } from 'react';
import { clientApi } from '@/lib/client/reader';

interface Item {
  id: number;
  kind: string;
  title: string;
  body: string;
  status: string;
  reply: string | null;
  createdAt: string;
}

const STATUS_LABEL: Record<string, string> = {
  open: '待处理',
  reviewing: '处理中',
  resolved: '已解决',
  rejected: '未采纳'
};

export default function FeedbackPage() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [disabled, setDisabled] = useState(false);
  const [form, setForm] = useState({ kind: 'bug', title: '', body: '', contact: '' });
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState('');

  const load = useCallback(async () => {
    const res = await clientApi.get<Item[]>('/api/v1/feedback');
    if (res.ok) setItems(res.data);
    else if (res.error.code === 'not_found') setDisabled(true);
    else setItems([]);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (form.title.trim().length < 4 || form.body.trim().length < 10) {
      setToast('标题至少 4 字，内容至少 10 字');
      return;
    }
    setSending(true);
    const res = await clientApi.post('/api/v1/feedback', {
      kind: form.kind,
      title: form.title.trim(),
      body: form.body.trim(),
      ...(form.contact.trim() ? { contact: form.contact.trim() } : {})
    });
    setSending(false);
    setToast(res.ok ? '已提交，感谢反馈' : res.error.message);
    if (res.ok) {
      setForm({ kind: 'bug', title: '', body: '', contact: '' });
      await load();
    }
    setTimeout(() => setToast(''), 2500);
  }

  if (disabled) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <div className="text-4xl" aria-hidden>
          🔧
        </div>
        <h1 className="mt-3 text-xl font-bold">反馈功能尚未开放</h1>
        <p className="mt-2 text-sm text-[rgb(var(--muted))]">该功能仍在开发中。</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold">反馈</h1>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">
          报告问题或提建议。联系方式可选，不填也能处理
        </p>
      </header>

      <form onSubmit={submit} className="space-y-3 rounded-3xl bg-[rgb(var(--surface))] p-5">
        <div className="flex gap-2">
          {[
            { id: 'bug', label: '问题' },
            { id: 'feature', label: '建议' },
            { id: 'content', label: '内容' },
            { id: 'other', label: '其他' }
          ].map((k) => (
            <button
              type="button"
              key={k.id}
              onClick={() => setForm({ ...form, kind: k.id })}
              aria-pressed={form.kind === k.id}
              className={`rounded-full px-3 py-1 text-sm ${
                form.kind === k.id
                  ? 'bg-[rgb(var(--ink))] text-[rgb(var(--canvas))]'
                  : 'border border-[rgb(var(--line))] text-[rgb(var(--muted))]'
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>

        <input
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          placeholder="标题（至少 4 字）"
          aria-label="反馈标题"
          maxLength={120}
          className="w-full rounded-xl border border-[rgb(var(--line))] bg-[rgb(var(--canvas))] px-3 py-2 text-sm"
        />
        <textarea
          value={form.body}
          onChange={(e) => setForm({ ...form, body: e.target.value })}
          placeholder="具体描述（至少 10 字）"
          aria-label="反馈内容"
          rows={4}
          maxLength={2000}
          className="w-full rounded-xl border border-[rgb(var(--line))] bg-[rgb(var(--canvas))] px-3 py-2 text-sm"
        />
        <input
          value={form.contact}
          onChange={(e) => setForm({ ...form, contact: e.target.value })}
          placeholder="联系方式（可选）"
          aria-label="联系方式（可选）"
          maxLength={120}
          className="w-full rounded-xl border border-[rgb(var(--line))] bg-[rgb(var(--canvas))] px-3 py-2 text-sm"
        />

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={sending}
            className="rounded-2xl bg-[rgb(var(--brand))] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {sending ? '提交中…' : '提交'}
          </button>
          {toast && <span role="status" className="text-sm text-[rgb(var(--muted))]">{toast}</span>}
        </div>
      </form>

      <section>
        <h2 className="mb-2 text-lg font-bold">我的反馈</h2>
        {items === null ? (
          <div className="py-6 text-center text-sm text-[rgb(var(--muted))]">加载中…</div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl bg-[rgb(var(--surface))] px-4 py-8 text-center text-sm text-[rgb(var(--muted))]">
            还没有提交过反馈
          </div>
        ) : (
          <div className="space-y-2">
            {items.map((it) => (
              <div key={it.id} className="rounded-2xl bg-[rgb(var(--surface))] p-4">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{it.title}</span>
                  <span
                    className={`ml-auto rounded px-1.5 py-0.5 text-[10px] ${
                      it.status === 'resolved'
                        ? 'bg-[rgb(var(--accent))]/15 text-[rgb(var(--accent))]'
                        : it.status === 'rejected'
                          ? 'bg-[rgb(var(--line))] text-[rgb(var(--muted))]'
                          : 'bg-[rgb(var(--brand))]/15 text-[rgb(var(--brand))]'
                    }`}
                  >
                    {STATUS_LABEL[it.status] ?? it.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[rgb(var(--muted))]">{it.body}</p>
                {it.reply && (
                  <p className="mt-2 rounded-xl bg-[rgb(var(--canvas))] px-3 py-2 text-xs">
                    <span className="text-[rgb(var(--muted))]">回复：</span>
                    {it.reply}
                  </p>
                )}
                <p className="mt-1 text-[11px] text-[rgb(var(--muted))]">
                  {new Date(it.createdAt).toLocaleString('zh-CN', { hour12: false })}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
