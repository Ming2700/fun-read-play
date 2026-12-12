'use client';

import { useCallback, useEffect, useState } from 'react';
import { clientApi } from '@/lib/client/reader';

interface UserRow {
  id: string;
  username: string;
  displayName: string | null;
  role: string;
  status: string;
  createdAt: string;
  lastLoginAt: string | null;
  boundReaders: number;
}

const ROLE_LABEL: Record<string, string> = { user: '用户', editor: '编辑', admin: '管理员' };

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const load = useCallback(async () => {
    const res = await clientApi.get<UserRow[]>('/api/v1/admin/users');
    if (res.ok) setUsers(res.data);
    else setError(res.error.message);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function patch(id: string, body: Record<string, string>) {
    const res = await clientApi.patch(`/api/v1/admin/users/${encodeURIComponent(id)}`, body);
    setToast(res.ok ? '已更新' : res.error.message);
    await load();
    setTimeout(() => setToast(''), 2000);
  }

  if (error) {
    return <div className="rounded-2xl bg-[rgb(var(--surface))] p-6 text-sm text-[rgb(var(--brand))]">{error}</div>;
  }
  if (!users) {
    return <div className="py-10 text-center text-sm text-[rgb(var(--muted))]">加载中…</div>;
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">用户管理</h1>
          <p className="mt-1 text-sm text-[rgb(var(--muted))]">
            共 {users.length} 个账号 · 改角色与封禁立即生效
          </p>
        </div>
        {toast && <span role="status" className="text-sm text-[rgb(var(--muted))]">{toast}</span>}
      </header>

      <div className="overflow-x-auto rounded-2xl bg-[rgb(var(--surface))]">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-[rgb(var(--line))] text-left text-xs text-[rgb(var(--muted))]">
              <th className="px-4 py-2.5">用户名</th>
              <th className="px-4 py-2.5">角色</th>
              <th className="px-4 py-2.5">状态</th>
              <th className="px-4 py-2.5 text-right">绑定读者</th>
              <th className="px-4 py-2.5">最近登录</th>
              <th className="px-4 py-2.5 text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-[rgb(var(--line))] last:border-0">
                <td className="px-4 py-2.5">
                  <span className="font-medium">{u.displayName || u.username}</span>
                  <span className="ml-2 text-xs text-[rgb(var(--muted))]">{u.username}</span>
                </td>
                <td className="px-4 py-2.5">
                  <select
                    value={u.role}
                    onChange={(e) => void patch(u.id, { role: e.target.value })}
                    className="rounded-lg border border-[rgb(var(--line))] bg-[rgb(var(--canvas))] px-2 py-1 text-xs"
                  >
                    <option value="user">用户</option>
                    <option value="editor">编辑</option>
                    <option value="admin">管理员</option>
                  </select>
                </td>
                <td className="px-4 py-2.5">
                  <span
                    className={`rounded px-2 py-0.5 text-xs ${
                      u.status === 'active'
                        ? 'bg-[rgb(var(--accent))]/15 text-[rgb(var(--accent))]'
                        : 'bg-[rgb(var(--brand))]/15 text-[rgb(var(--brand))]'
                    }`}
                  >
                    {u.status === 'active' ? '正常' : '已封禁'}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">{u.boundReaders}</td>
                <td className="px-4 py-2.5 text-xs text-[rgb(var(--muted))]">
                  {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('zh-CN', { hour12: false }) : '从未'}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    onClick={() => void patch(u.id, { status: u.status === 'active' ? 'banned' : 'active' })}
                    className={u.status === 'active' ? 'text-[rgb(var(--brand))]' : 'text-[rgb(var(--accent))]'}
                  >
                    {u.status === 'active' ? '封禁' : '解封'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="rounded-2xl border border-dashed border-[rgb(var(--line))] p-4 text-xs leading-relaxed text-[rgb(var(--muted))]">
        封禁会立即踢掉该用户所有会话；不能修改自己的角色或封禁自己（防自锁）。
        所有变更写入审计日志。{Object.entries(ROLE_LABEL).map(([k, v]) => `${k}=${v}`).join(' / ')}
      </p>
    </div>
  );
}
