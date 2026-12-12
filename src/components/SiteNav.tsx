'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { authApi, clearSession, getSessionToken, type SessionUser } from '@/lib/client/auth';
import { ThemeToggle } from './ThemeToggle';
import { LocaleToggle } from './LocaleToggle';
import { t } from '@/lib/i18n';

const links = [
  { href: '/', label: t('nav.home') },
  { href: '/games', label: t('nav.games') },
  { href: '/read', label: t('nav.read') },
  { href: '/announcements', label: t('nav.announcements') },
  { href: '/leaderboard', label: t('nav.leaderboard') },
  { href: '/search', label: t('nav.search') },
  { href: '/challenges', label: t('nav.challenges') },
  { href: '/feedback', label: t('nav.feedback') },
  { href: '/profile', label: t('nav.profile') },
  { href: '/settings', label: t('nav.settings') }
];

export function SiteNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!getSessionToken()) return;
    authApi.me().then((r) => {
      if (r.ok && r.data.user) setUser(r.data.user);
    });
  }, [pathname]);

  // 未读数：每次路由变化刷新（轻量轮询的替代方案）
  useEffect(() => {
    import('@/lib/client/reader').then(({ clientApi }) => {
      clientApi.get<{ unread: number }>('/api/v1/notifications?unread=1').then((r) => {
        if (r.ok) setUnread(r.data.unread);
      });
    });
  }, [pathname]);

  async function handleLogout() {
    await authApi.logout();
    clearSession();
    setUser(null);
    router.push('/');
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[rgb(var(--line))] bg-[rgb(var(--canvas))]/85 backdrop-blur">
      <nav className="mx-auto flex w-full max-w-5xl items-center gap-1 px-4 py-3">
        <Link href="/" className="mr-auto flex items-center gap-2 font-semibold">
          <span aria-hidden className="text-lg">
            🎲
          </span>
          <span className="hidden sm:inline">Fun Read Play</span>
        </Link>

        {links.map((l) => {
          const active = l.href === '/' ? pathname === '/' : pathname.startsWith(l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active ? 'page' : undefined}
              className={`rounded-full px-3 py-1.5 text-sm transition-colors ${
                active
                  ? 'bg-[rgb(var(--ink))] text-[rgb(var(--canvas))]'
                  : 'text-[rgb(var(--muted))] hover:bg-[rgb(var(--surface))]'
              }`}
            >
              {l.label}
            </Link>
          );
        })}

        <LocaleToggle />
        <ThemeToggle />

        <Link
          href="/notifications"
          aria-label="通知"
          className="relative rounded-full px-2 py-1.5 text-sm text-[rgb(var(--muted))] hover:bg-[rgb(var(--surface))]"
        >
          🔔
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[rgb(var(--brand))] px-1 text-[10px] font-bold text-white">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </Link>

        {user ? (
          <span className="flex items-center gap-2">
            <span className="hidden text-sm text-[rgb(var(--muted))] sm:inline">
              {user.displayName || user.username}
            </span>
            <button
              onClick={handleLogout}
              className="rounded-full border border-[rgb(var(--line))] px-3 py-1.5 text-sm text-[rgb(var(--muted))]"
            >
              退出
            </button>
          </span>
        ) : (
          <Link
            href="/login"
            className="rounded-full bg-[rgb(var(--brand))] px-3 py-1.5 text-sm font-semibold text-white"
          >
            登录
          </Link>
        )}
      </nav>
    </header>
  );
}
