'use client';

import { useCallback, useEffect, useState } from 'react';
import { clientApi } from '@/lib/client/reader';

interface Row {
  id: number;
  title: string;
  body: string;
  pinned: boolean;
  status: string;
  publishedAt: string | null;
  createdAt: string;
}

export default function AdminAnnouncementsPage() {
  const [items, setItems] = useState<Row[] | null>(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [form, setForm] = useState({ title: '', body: '', pinned: false, publish: true });
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    const res = await clientApi.get<Row[]>('/api/v1/announcements?all=1');
    if (res.ok) setItems(res.data);
    else setError(res.error.message);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create() {
    if (!form.title.trim() || !form.body.trim()) {
      setToast('标题与正文都要填');
      return;
    }
    setCreating(true);
    const res = await clientApi.post('/api/v1/announcements', form);
    setCreating(false);
    setToast(res.ok ? '已发布' : res.error.message);
    if (res.ok) setForm({ title: '', body: '', pinned: false, publish: true });
    await load();
    setTimeout(() => setToast(''), 2000);
  }

  async function patch(id: number, body: Record<string, unknown>) {
    const res = await clientApi.patch(`/api/v1/admin/announcements/${id}`, body);
    setToast(res.ok ? '已更新' : res.error.message);
    await load();
    setTimeout(() => setToast(''), 2000);
  }

  async function remove(id: number, title: string) {
    if (!confirm(`删除公告《${title}》？`)) return;
    const res = await clientApi.delete(`/api/v1/admin/announcements/${id}`);
    setToast(res.ok ? '已删除' : res.error.message);
    await load();
    setTimeout(() => setToast(''), 2000);
  }

  if (error) {
    return <div className="rounded-2xl bg-[rgb(var(--surface))] p-6 text-sm text-[rgb(var(--brand))]">{error}</div>;
  }

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">公告管理</h1>
          <p className="mt-1 text-sm text-[rgb(var(--muted))]">发布后前台立即可见</p>
        </div>
        {toast && <span role="status" className="text-sm text-[rgb(var(--muted))]">{toast}</span>}
      </header>

      <section className="space-y-3 rounded-2xl bg-[rgb(var(--surface))] p-5">
        <h2 className="text-sm font-semibold">新建公告</h2>
        <input
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          placeholder="标题"
          aria-label="公告标题"
          className="w-full rounded-xl border border-[rgb(var(--line))] bg-[rgb(var(--canvas))] px-3 py-2 text-sm"
        />
        <textarea
          value={form.body}
          onChange={(e) => setForm({ ...form, body: e.target.value })}
          placeholder="正文"
          aria-label="公告正文"
          rows={4}
          className="w-full rounded-xl border border-[rgb(var(--line))] bg-[rgb(var(--canvas))] px-3 py-2 text-sm"
        />
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.pinned}
              onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
            />
            置顶
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.publish}
              onChange={(e) => setForm({ ...form, publish: e.target.checked })}
            />
            立即发布（取消则存草稿）
          </label>
          <button
            onClick={create}
            disabled={creating}
            className="ml-auto rounded-2xl bg-[rgb(var(--brand))] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {creating ? '提交中…' : '创建'}
          </button>
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-[rgb(var(--muted))]">全部公告（含草稿）</h2>
        {items === null ? (
          <div className="py-8 text-center text-sm text-[rgb(var(--muted))]">加载中…</div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[rgb(var(--line))] px-4 py-8 text-center text-sm text-[rgb(var(--muted))]">
            还没有公告
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl bg-[rgb(var(--surface))]">
            {items.map((a) => (
              <div key={a.id} className="border-b border-[rgb(var(--line))] px-4 py-3 last:border-0">
                <div className="flex flex-wrap items-center gap-2">
                  {a.pinned && (
                    <span className="rounded bg-[rgb(var(--brand))]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[rgb(var(--brand))]">
                      置顶
                    </span>
                  )}
                  <span className="font-medium">{a.title}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] ${
                      a.status === 'published'
                        ? 'bg-[rgb(var(--accent))]/15 text-[rgb(var(--accent))]'
                        : 'bg-[rgb(var(--line))] text-[rgb(var(--muted))]'
                    }`}
                  >
                    {a.status === 'published' ? '已发布' : a.status === 'draft' ? '草稿' : '已归档'}
                  </span>
                  <span className="ml-auto flex gap-3 text-xs">
                    <button onClick={() => void patch(a.id, { pinned: !a.pinned })} className="text-[rgb(var(--accent))]">
                      {a.pinned ? '取消置顶' : '置顶'}
                    </button>
                    <button
                      onClick={() => void patch(a.id, { status: a.status === 'published' ? 'draft' : 'published' })}
                      className="text-[rgb(var(--accent))]"
                    >
                      {a.status === 'published' ? '转草稿' : '发布'}
                    </button>
                    <button onClick={() => void remove(a.id, a.title)} className="text-[rgb(var(--brand))]">
                      删除
                    </button>
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-[rgb(var(--muted))]">{a.body}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
