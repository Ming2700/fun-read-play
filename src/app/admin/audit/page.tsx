'use client';

import { useCallback, useEffect, useState } from 'react';
import { clientApi } from '@/lib/client/reader';

interface AuditRow {
  id: number;
  action: string;
  actor: string;
  targetType: string | null;
  targetId: string | null;
  result: string;
  detail: Record<string, unknown> | null;
  requestId: string | null;
  createdAt: string;
}

const ACTIONS = [
  '',
  'content.import',
  'content.verify',
  'flag.toggle',
  'admin.login',
  'admin.login_failed',
  'config.change',
  'client.error'
];

export default function AdminAuditPage() {
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [error, setError] = useState('');
  const [action, setAction] = useState('');
  const [keyword, setKeyword] = useState('');

  const load = useCallback(async () => {
    const qs = new URLSearchParams({ limit: '200' });
    if (action) qs.set('action', action);
    const res = await clientApi.get<{ items: AuditRow[] }>(`/api/v1/admin/audit?${qs}`);
    if (res.ok) setRows(res.data.items);
    else setError(res.error.message);
  }, [action]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = rows?.filter((r) => {
    if (!keyword) return true;
    const k = keyword.toLowerCase();
    return (
      r.actor.toLowerCase().includes(k) ||
      (r.targetId ?? '').toLowerCase().includes(k) ||
      JSON.stringify(r.detail ?? {}).toLowerCase().includes(k)
    );
  });

  if (error) {
    return <div className="rounded-2xl bg-[rgb(var(--surface))] p-6 text-sm text-[rgb(var(--brand))]">{error}</div>;
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold">审计日志</h1>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">只追加，不可修改；按 action 过滤与关键词搜索</p>
      </header>

      <div className="flex flex-wrap gap-2">
        <select
          value={action}
          onChange={(e) => setAction(e.target.value)}
          className="rounded-xl border border-[rgb(var(--line))] bg-[rgb(var(--surface))] px-3 py-1.5 text-sm"
        >
          {ACTIONS.map((a) => (
            <option key={a} value={a}>
              {a || '全部 action'}
            </option>
          ))}
        </select>
        <input
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="搜索 actor / 目标 / 详情"
          aria-label="搜索审计日志"
          className="flex-1 rounded-xl border border-[rgb(var(--line))] bg-[rgb(var(--surface))] px-3 py-1.5 text-sm"
        />
        <button
          onClick={() => void load()}
          className="rounded-xl border border-[rgb(var(--line))] px-3 py-1.5 text-sm text-[rgb(var(--muted))]"
        >
          刷新
        </button>
      </div>

      {rows === null ? (
        <div className="py-10 text-center text-sm text-[rgb(var(--muted))]">加载中…</div>
      ) : filtered && filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[rgb(var(--line))] px-4 py-10 text-center text-sm text-[rgb(var(--muted))]">
          没有匹配的审计记录
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-[rgb(var(--surface))]">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-[rgb(var(--line))] text-left text-xs text-[rgb(var(--muted))]">
                <th className="px-4 py-2.5">时间</th>
                <th className="px-4 py-2.5">action</th>
                <th className="px-4 py-2.5">actor</th>
                <th className="px-4 py-2.5">目标</th>
                <th className="px-4 py-2.5">结果</th>
                <th className="px-4 py-2.5">详情</th>
              </tr>
            </thead>
            <tbody>
              {(filtered ?? []).map((r) => (
                <tr key={r.id} className="border-b border-[rgb(var(--line))] last:border-0">
                  <td className="whitespace-nowrap px-4 py-2 text-xs text-[rgb(var(--muted))]">
                    {new Date(r.createdAt).toLocaleString('zh-CN', { hour12: false })}
                  </td>
                  <td className="px-4 py-2">
                    <code className="rounded bg-[rgb(var(--canvas))] px-1.5 py-0.5 text-xs">{r.action}</code>
                  </td>
                  <td className="px-4 py-2 text-xs">{r.actor}</td>
                  <td className="px-4 py-2 text-xs text-[rgb(var(--muted))]">
                    {r.targetType ? `${r.targetType}:${r.targetId ?? '—'}` : '—'}
                  </td>
                  <td className="px-4 py-2">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] ${
                        r.result === 'ok'
                          ? 'bg-[rgb(var(--accent))]/15 text-[rgb(var(--accent))]'
                          : 'bg-[rgb(var(--brand))]/15 text-[rgb(var(--brand))]'
                      }`}
                    >
                      {r.result}
                    </span>
                  </td>
                  <td className="max-w-[240px] truncate px-4 py-2 text-xs text-[rgb(var(--muted))]">
                    {r.detail ? JSON.stringify(r.detail) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
