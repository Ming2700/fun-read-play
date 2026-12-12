'use client';

import { useEffect, useState } from 'react';
import { clientApi } from '@/lib/client/reader';

interface ConfigEntry {
  key: string;
  present: boolean;
  sensitive: boolean;
}

interface ConfigData {
  environment: string;
  ok: boolean;
  entries: ConfigEntry[];
  issues: { key: string; message: string }[];
  flags: Record<string, boolean>;
  limits: { sessionDays: number; lockWindowMs: number; lockThreshold: number };
}

export default function AdminConfigPage() {
  const [data, setData] = useState<ConfigData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    clientApi.get<ConfigData>('/api/v1/admin/config').then((r) => {
      if (r.ok) setData(r.data);
      else setError(r.error.message);
    });
  }, []);

  if (error) {
    return <div className="rounded-2xl bg-[rgb(var(--surface))] p-6 text-sm text-[rgb(var(--brand))]">{error}</div>;
  }
  if (!data) {
    return <div className="py-10 text-center text-sm text-[rgb(var(--muted))]">加载中…</div>;
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">配置与开关</h1>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">
          只读视图 · 环境 <code>{data.environment}</code> · 敏感项只显示是否存在，不显示值
        </p>
      </header>

      {data.issues.length > 0 && (
        <div className="rounded-2xl bg-[rgb(var(--brand))]/10 p-4 text-sm text-[rgb(var(--brand))]">
          <p className="font-semibold">配置有问题：</p>
          <ul className="mt-1 list-disc pl-5">
            {data.issues.map((i) => (
              <li key={i.key}>
                {i.key}: {i.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <section>
        <h2 className="mb-2 text-sm font-semibold text-[rgb(var(--muted))]">Feature Flags</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(data.flags).map(([name, on]) => (
            <div key={name} className="flex items-center justify-between rounded-xl bg-[rgb(var(--surface))] px-4 py-2.5">
              <code className="text-sm">{name}</code>
              <span
                className={`rounded px-2 py-0.5 text-[10px] ${
                  on
                    ? 'bg-[rgb(var(--accent))]/15 text-[rgb(var(--accent))]'
                    : 'bg-[rgb(var(--line))] text-[rgb(var(--muted))]'
                }`}
              >
                {on ? '开启' : '关闭'}
              </span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-[rgb(var(--muted))]">
          修改方式：在 <code>.env</code> 的 <code>NEXT_PUBLIC_FEATURE_FLAGS</code> 里增删后重启。
        </p>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-[rgb(var(--muted))]">环境变量</h2>
        <div className="overflow-hidden rounded-2xl bg-[rgb(var(--surface))]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[rgb(var(--line))] text-left text-xs text-[rgb(var(--muted))]">
                <th className="px-4 py-2">键名</th>
                <th className="px-4 py-2">是否配置</th>
                <th className="px-4 py-2">敏感</th>
              </tr>
            </thead>
            <tbody>
              {data.entries.map((e) => (
                <tr key={e.key} className="border-b border-[rgb(var(--line))] last:border-0">
                  <td className="px-4 py-2">
                    <code className="text-xs">{e.key}</code>
                  </td>
                  <td className="px-4 py-2">
                    <span className={e.present ? 'text-[rgb(var(--accent))]' : 'text-[rgb(var(--muted))]'}>
                      {e.present ? '已配置' : '未配置'}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-xs text-[rgb(var(--muted))]">{e.sensitive ? '是（值不可见）' : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-[rgb(var(--muted))]">安全限额</h2>
        <div className="grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl bg-[rgb(var(--surface))] px-4 py-2.5 text-sm">
            会话有效期 <b className="ml-1">{data.limits.sessionDays} 天</b>
          </div>
          <div className="rounded-xl bg-[rgb(var(--surface))] px-4 py-2.5 text-sm">
            锁定时窗 <b className="ml-1">{Math.round(data.limits.lockWindowMs / 60000)} 分钟</b>
          </div>
          <div className="rounded-xl bg-[rgb(var(--surface))] px-4 py-2.5 text-sm">
            失败阈值 <b className="ml-1">{data.limits.lockThreshold} 次</b>
          </div>
        </div>
      </section>
    </div>
  );
}
