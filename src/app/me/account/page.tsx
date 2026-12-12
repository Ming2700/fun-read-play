'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { clientApi } from '@/lib/client/reader';
import { authApi, clearSession, getSessionToken } from '@/lib/client/auth';

export default function AccountSettingsPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const loggedIn = !!getSessionToken();

  async function exportData() {
    setBusy(true);
    try {
      const res = await fetch('/api/v1/me/export', {
        headers: { 'x-reader-id': localStorage.getItem('frp:reader-id') ?? '', 'x-session-token': getSessionToken() }
      });
      if (!res.ok) {
        setMessage('导出失败，请稍后重试');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fun-read-play-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage('已下载');
    } finally {
      setBusy(false);
      setTimeout(() => setMessage(''), 2500);
    }
  }

  async function deleteAccount() {
    if (confirmText !== '确认删除') {
      setMessage('请输入「确认删除」四个字');
      return;
    }
    if (loggedIn && !username.trim()) {
      setMessage('请输入用户名确认');
      return;
    }

    setBusy(true);
    const res = await clientApi.post<{ deleted: boolean }>('/api/v1/me/delete', {
      confirm: true,
      ...(loggedIn ? { username: username.trim() } : {})
    });
    setBusy(false);

    if (!res.ok) {
      setMessage(res.error.message);
      return;
    }

    if (loggedIn) {
      await authApi.logout().catch(() => {});
      clearSession();
    }
    try {
      localStorage.removeItem('frp:reader-id');
    } catch {
      /* ignore */
    }
    setMessage('已删除，即将返回首页');
    setTimeout(() => router.push('/'), 1500);
  }

  return (
    <div className="mx-auto max-w-lg space-y-6 py-6">
      <nav className="text-sm text-[rgb(var(--muted))]">
        <Link href="/profile" className="hover:underline">我的</Link>
        <span className="px-1.5">/</span>
        <span>账号与数据</span>
      </nav>

      <h1 className="text-2xl font-bold">账号与数据</h1>

      <section className="rounded-3xl bg-[rgb(var(--surface))] p-5">
        <h2 className="font-semibold">导出我的数据</h2>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">
          下载 JSON，包含阅读进度、游戏记录、积分流水、成就、收藏、书签、通知、偏好、反馈。
        </p>
        <button
          onClick={exportData}
          disabled={busy}
          className="mt-3 rounded-2xl bg-[rgb(var(--brand))] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          下载 JSON
        </button>
      </section>

      <section className="rounded-3xl border border-[rgb(var(--brand))]/30 p-5">
        <h2 className="font-semibold text-[rgb(var(--brand))]">删除数据</h2>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">
          {loggedIn
            ? '将删除账号及其绑定的全部数据（进度、积分、收藏等），不可恢复。'
            : '将删除当前匿名身份下的全部数据，不可恢复。'}
        </p>

        {loggedIn && (
          <label className="mt-3 block">
            <span className="text-sm text-[rgb(var(--muted))]">输入用户名确认</span>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[rgb(var(--line))] bg-[rgb(var(--canvas))] px-3 py-2 text-sm"
            />
          </label>
        )}

        <label className="mt-3 block">
          <span className="text-sm text-[rgb(var(--muted))]">输入「确认删除」</span>
          <input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="确认删除"
            className="mt-1 w-full rounded-xl border border-[rgb(var(--line))] bg-[rgb(var(--canvas))] px-3 py-2 text-sm"
          />
        </label>

        <button
          onClick={deleteAccount}
          disabled={busy}
          className="mt-3 rounded-2xl border border-[rgb(var(--brand))] px-5 py-2 text-sm font-semibold text-[rgb(var(--brand))] disabled:opacity-60"
        >
          {busy ? '处理中…' : '永久删除'}
        </button>

        {message && (
          <p role="status" className="mt-2 text-sm text-[rgb(var(--muted))]">{message}</p>
        )}
      </section>

      <p className="text-xs text-[rgb(var(--muted))]">
        相关说明见
        <Link href="/privacy" className="mx-1 text-[rgb(var(--brand))] hover:underline">隐私政策</Link>
        与
        <Link href="/terms" className="mx-1 text-[rgb(var(--brand))] hover:underline">用户协议</Link>
        。
      </p>
    </div>
  );
}
