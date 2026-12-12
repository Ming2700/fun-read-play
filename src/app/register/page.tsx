'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { authApi, setSessionToken } from '@/lib/client/auth';
import { getReaderId } from '@/lib/client/reader';

export default function RegisterPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (password !== confirm) {
      setError('两次输入的密码不一致');
      return;
    }

    setLoading(true);
    const res = await authApi.register(username, password);
    if (!res.ok) {
      setError(res.error.message);
      setLoading(false);
      return;
    }

    setSessionToken(res.data.token);
    getReaderId();
    await authApi.bind();
    router.push('/profile');
  }

  return (
    <div className="mx-auto max-w-sm space-y-6 py-10">
      <header className="text-center">
        <h1 className="text-2xl font-bold">注册</h1>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">
          只需用户名与密码。不收集手机号、邮箱
        </p>
      </header>

      <form onSubmit={submit} className="space-y-4 rounded-3xl bg-[rgb(var(--surface))] p-6">
        <label className="block">
          <span className="text-sm text-[rgb(var(--muted))]">用户名</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            required
            minLength={3}
            maxLength={64}
            placeholder="3–64 位，字母数字与 _ . @ -"
            className="mt-1 w-full rounded-xl border border-[rgb(var(--line))] bg-[rgb(var(--canvas))] px-3 py-2 text-sm"
          />
        </label>
        <label className="block">
          <span className="text-sm text-[rgb(var(--muted))]">密码</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            required
            minLength={8}
            placeholder="至少 8 位，含字母与数字"
            className="mt-1 w-full rounded-xl border border-[rgb(var(--line))] bg-[rgb(var(--canvas))] px-3 py-2 text-sm"
          />
        </label>
        <label className="block">
          <span className="text-sm text-[rgb(var(--muted))]">确认密码</span>
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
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
          {loading ? '注册中…' : '注册'}
        </button>
      </form>

      <p className="text-center text-sm text-[rgb(var(--muted))]">
        已有账号？
        <Link href="/login" className="ml-1 text-[rgb(var(--brand))] hover:underline">
          去登录
        </Link>
      </p>
    </div>
  );
}
