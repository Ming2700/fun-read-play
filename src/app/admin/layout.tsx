'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { authApi, getSessionToken, type SessionUser } from '@/lib/client/auth';

const NAV = [
  { href: '/admin', label: '仪表盘', icon: '📊' },
  { href: '/admin/content', label: '内容管理', icon: '📚' },
  { href: '/admin/users', label: '用户管理', icon: '👥' },
  { href: '/admin/announcements', label: '公告管理', icon: '📢' },
  { href: '/admin/feedback', label: '反馈管理', icon: '💬' },
  { href: '/admin/audit', label: '审计日志', icon: '🧾' },
  { href: '/admin/config', label: '配置与开关', icon: '⚙️' }
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [state, setState] = useState<'checking' | 'ok' | 'denied'>('checking');
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    if (!getSessionToken()) {
      setState('denied');
      return;
    }
    authApi.me().then((r) => {
      if (r.ok && r.data.user && r.data.user.role === 'admin') {
        setUser(r.data.user);
        setState('ok');
      } else {
        setState('denied');
      }
    });
  }, []);

  if (state === 'checking') {
    return <div className="py-16 text-center text-sm text-[rgb(var(--muted))]">正在校验权限…</div>;
  }

  if (state === 'denied') {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <div className="text-4xl" aria-hidden>
          🔒
        </div>
        <h1 className="mt-3 text-xl font-bold">需要管理员权限</h1>
        <p className="mt-2 text-sm text-[rgb(var(--muted))]">
          当前身份无权访问后台。请用管理员账号登录。
        </p>
        <Link
          href="/login"
          className="mt-4 inline-block rounded-full bg-[rgb(var(--brand))] px-5 py-2 text-sm font-semibold text-white"
        >
          去登录
        </Link>
      </div>
    );
  }

  return (
    <div className="flex gap-6">
      <aside className="hidden w-48 flex-none sm:block">
        <div className="sticky top-20 space-y-1">
          <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-[rgb(var(--muted))]">
            后台管理
          </p>
          {NAV.map((n) => {
            const active = n.href === '/admin' ? pathname === '/admin' : pathname.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors ${
                  active
                    ? 'bg-[rgb(var(--ink))] text-[rgb(var(--canvas))]'
                    : 'text-[rgb(var(--muted))] hover:bg-[rgb(var(--surface))]'
                }`}
              >
                <span aria-hidden>{n.icon}</span>
                {n.label}
              </Link>
            );
          })}
          <p className="px-3 pt-4 text-[11px] text-[rgb(var(--muted))]">
            当前：{user?.displayName || user?.username}
          </p>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* 移动端横向导航 */}
        <div className="mb-4 flex gap-2 overflow-x-auto sm:hidden">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="flex-none rounded-full border border-[rgb(var(--line))] px-3 py-1.5 text-xs"
            >
              {n.label}
            </Link>
          ))}
        </div>
        {children}
      </div>
    </div>
  );
}
