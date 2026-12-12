'use client';

import { useCallback, useEffect, useState } from 'react';
import { clientApi } from '@/lib/client/reader';

interface BookRow {
  id: string;
  title: string;
  author: string;
  dynasty: string | null;
  chapterCount: number;
  charCount: number;
  license: string | null;
  origin: string | null;
}

export default function AdminContentPage() {
  const [books, setBooks] = useState<BookRow[] | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({ title: '', author: '', dynasty: '', description: '' });
  const [toast, setToast] = useState('');

  const load = useCallback(async () => {
    const res = await clientApi.get<BookRow[]>('/api/v1/admin/books');
    if (res.ok) setBooks(res.data);
    else setError(res.error.message);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function startEdit(b: BookRow) {
    setEditing(b.id);
    setForm({ title: b.title, author: b.author, dynasty: b.dynasty ?? '', description: '' });
  }

  async function save(id: string) {
    const patch: Record<string, string> = { title: form.title, author: form.author };
    if (form.dynasty) patch.dynasty = form.dynasty;
    const res = await clientApi.patch(`/api/v1/admin/books/${encodeURIComponent(id)}`, patch);
    setToast(res.ok ? '已保存' : res.error.message);
    setEditing(null);
    await load();
    setTimeout(() => setToast(''), 2000);
  }

  async function remove(id: string, title: string) {
    if (!confirm(`确定删除《${title}》及其全部章节？此操作不可撤销。`)) return;
    const res = await clientApi.delete(`/api/v1/admin/books/${encodeURIComponent(id)}`);
    setToast(res.ok ? '已删除' : res.error.message);
    await load();
    setTimeout(() => setToast(''), 2000);
  }

  if (error) {
    return <div className="rounded-2xl bg-[rgb(var(--surface))] p-6 text-sm text-[rgb(var(--brand))]">{error}</div>;
  }
  if (!books) {
    return <div className="py-10 text-center text-sm text-[rgb(var(--muted))]">加载中…</div>;
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">内容管理</h1>
          <p className="mt-1 text-sm text-[rgb(var(--muted))]">
            共 {books.length} 本 · 正文通过导入脚本写入，此处维护元数据与来源
          </p>
        </div>
        {toast && <span role="status" className="text-sm text-[rgb(var(--muted))]">{toast}</span>}
      </header>

      <div className="overflow-hidden rounded-2xl bg-[rgb(var(--surface))]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[rgb(var(--line))] text-left text-xs text-[rgb(var(--muted))]">
              <th className="px-4 py-2.5">书名</th>
              <th className="px-4 py-2.5">作者</th>
              <th className="px-4 py-2.5 text-right">章节</th>
              <th className="px-4 py-2.5 text-right">字数</th>
              <th className="px-4 py-2.5">许可</th>
              <th className="px-4 py-2.5 text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            {books.map((b) => (
              <tr key={b.id} className="border-b border-[rgb(var(--line))] last:border-0">
                <td className="px-4 py-2.5">
                  {editing === b.id ? (
                    <input
                      value={form.title}
                      aria-label="书名"
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      className="w-full rounded-lg border border-[rgb(var(--line))] bg-[rgb(var(--canvas))] px-2 py-1"
                    />
                  ) : (
                    <>
                      <span className="font-medium">{b.title}</span>
                      <span className="ml-2 text-xs text-[rgb(var(--muted))]">{b.id}</span>
                    </>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  {editing === b.id ? (
                    <input
                      value={form.author}
                      aria-label="作者"
                      onChange={(e) => setForm({ ...form, author: e.target.value })}
                      className="w-full rounded-lg border border-[rgb(var(--line))] bg-[rgb(var(--canvas))] px-2 py-1"
                    />
                  ) : (
                    <span className="text-[rgb(var(--muted))]">
                      {b.author}
                      {b.dynasty ? ` · ${b.dynasty}` : ''}
                    </span>
                  )}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">{b.chapterCount}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{b.charCount.toLocaleString()}</td>
                <td className="px-4 py-2.5 text-xs text-[rgb(var(--muted))]">{b.license ?? '—'}</td>
                <td className="px-4 py-2.5 text-right">
                  {editing === b.id ? (
                    <span className="flex justify-end gap-2">
                      <button onClick={() => void save(b.id)} className="text-[rgb(var(--brand))]">
                        保存
                      </button>
                      <button onClick={() => setEditing(null)} className="text-[rgb(var(--muted))]">
                        取消
                      </button>
                    </span>
                  ) : (
                    <span className="flex justify-end gap-3">
                      <button onClick={() => startEdit(b)} className="text-[rgb(var(--accent))]">
                        编辑
                      </button>
                      <button
                        onClick={() => void remove(b.id, b.title)}
                        className="text-[rgb(var(--brand))]"
                      >
                        删除
                      </button>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="rounded-2xl border border-dashed border-[rgb(var(--line))] p-4 text-xs leading-relaxed text-[rgb(var(--muted))]">
        章节正文（每回数千字）不走页面编辑，通过 <code>npm run db:seed</code> 从
        <code> content/books/*.json </code>导入，保证完整性校验与来源可追溯。
        删除书籍会级联删除其全部章节，操作会写入审计日志。
      </p>
    </div>
  );
}
