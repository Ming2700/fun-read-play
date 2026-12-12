'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { authApi, setSessionToken } from '@/lib/client/auth';
import { getReaderId } from '@/lib/client/reader';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const res = await authApi.login(username, password);
    if (!res.ok) {
      setError(res.error.message);
      setLoading(false);
      return;
    }

    setSessionToken(res.data.token);
    getReaderId(); // 确保匿名 ID 存在，随后绑定
    await authApi.bind(); // 把历史进度绑到账号
    router.push('/profile');
  }

  return (
    <div className="mx-auto max-w-sm space-y-6 py-10">
      <header className="text-center">
        <h1 className="text-2xl font-bold">登录</h1>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">登录后进度与积分跟随账号，换设备不丢</p>
      </header>

      <form onSubmit={submit} className="space-y-4 rounded-3xl bg-[rgb(var(--surface))] p-6">
        <label className="block">
          <span className="text-sm text-[rgb(var(--muted))]">用户名</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            required
            className="mt-1 w-full rounded-xl border border-[rgb(var(--line))] bg-[rgb(var(--canvas))] px-3 py-2 text-sm"
          />
        </label>
        <label className="block">
          <span className="text-sm text-[rgb(var(--muted))]">密码</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
            className="mt-1 w-full rounded-xl border border-[rgb(var(--line))] bg-[rgb(var(--canvas))] px-3 py-2 text-sm"
          />
        </label>

        {error && (
          <p role="alert" className="rounded-xl bg-[rgb(var(--brand))]/10 px-3 py-2 text-sm text-[rgb(var(--brand))]">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-2xl bg-[rgb(var(--brand))] py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {loading ? '登录中…' : '登录'}
        </button>
      </form>

      <p className="text-center text-sm text-[rgb(var(--muted))]">
        还没有账号？
        <Link href="/register" className="ml-1 text-[rgb(var(--brand))] hover:underline">
          注册一个
        </Link>
      </p>
    </div>
  );
}
