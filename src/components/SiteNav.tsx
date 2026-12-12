'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { authApi, clearSession, getSessionToken, type SessionUser } from '@/lib/client/auth';
import { ThemeToggle } from './ThemeToggle';
import { LocaleToggle } from './LocaleToggle';
import { t } from '@/lib/i18n';

/** 桌面端完整导航（10 项） */
const DESKTOP_LINKS = [
  { href: '/', label: 'nav.home', key: 'home' },
  { href: '/games', label: 'nav.games', key: 'games' },
  { href: '/read', label: 'nav.read', key: 'read' },
  { href: '/announcements', label: 'nav.announcements', key: 'ann' },
  { href: '/leaderboard', label: 'nav.leaderboard', key: 'rank' },
  { href: '/search', label: 'nav.search', key: 'search' },
  { href: '/challenges', label: 'nav.challenges', key: 'chal' },
  { href: '/feedback', label: 'nav.feedback', key: 'fb' },
  { href: '/profile', label: 'nav.profile', key: 'me' },
  { href: '/settings', label: 'nav.settings', key: 'set' }
] as const;

/** 移动端底部标签（5 项，其余收进「我的」） */
const MOBILE_TABS = [
  { href: '/', label: '首页', icon: '🏠', key: 'home' },
  { href: '/games', label: '游戏', icon: '🎮', key: 'games' },
  { href: '/read', label: '书架', icon: '📚', key: 'read' },
  { href: '/leaderboard', label: '排行', icon: '🏆', key: 'rank' },
  { href: '/profile', label: '我的', icon: '👤', key: 'me' }
] as const;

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

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  return (
    <>
      {/* 顶部栏：品牌 + 工具（移动与桌面共用） */}
      <header className="sticky top-0 z-40 border-b border-[rgb(var(--line))] bg-[rgb(var(--canvas))]/85 backdrop-blur">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-2 px-4 py-2.5">
          <Link href="/" className="mr-auto flex flex-none items-center gap-2 font-semibold">
            <span aria-hidden className="text-lg">
              🎲
            </span>
            <span className="hidden sm:inline">Fun Read Play</span>
          </Link>

          {/* 桌面端：完整导航 */}
          <nav className="hidden items-center gap-1 lg:flex" aria-label="主导航">
            {DESKTOP_LINKS.map((l) => (
              <Link
                key={l.key}
                href={l.href}
                aria-current={isActive(l.href) ? 'page' : undefined}
                className={`whitespace-nowrap rounded-full px-2.5 py-1.5 text-sm transition-colors ${
                  isActive(l.href)
                    ? 'bg-[rgb(var(--ink))] text-[rgb(var(--canvas))]'
                    : 'text-[rgb(var(--muted))] hover:bg-[rgb(var(--surface))]'
                }`}
              >
                {t(l.label)}
              </Link>
            ))}
          </nav>

          {/* 移动端：只放关键入口，避免挤爆 */}
          <nav className="flex items-center gap-0.5 lg:hidden" aria-label="快捷入口">
            <Link
              href="/search"
              aria-label="搜索"
              className="rounded-full px-2 py-1.5 text-sm text-[rgb(var(--muted))] hover:bg-[rgb(var(--surface))]"
            >
              🔍
            </Link>
            <Link
              href="/notifications"
              aria-label={`通知${unread > 0 ? `，${unread} 条未读` : ''}`}
              className="relative rounded-full px-2 py-1.5 text-sm text-[rgb(var(--muted))] hover:bg-[rgb(var(--surface))]"
            >
              🔔
              {unread > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[rgb(var(--brand))] px-1 text-[10px] font-bold text-white">
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
            </Link>
          </nav>

          {/* 桌面端的通知入口 */}
          <Link
            href="/notifications"
            aria-label={`通知${unread > 0 ? `，${unread} 条未读` : ''}`}
            className="relative hidden rounded-full px-2 py-1.5 text-sm text-[rgb(var(--muted))] hover:bg-[rgb(var(--surface))] lg:block"
          >
            🔔
            {unread > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[rgb(var(--brand))] px-1 text-[10px] font-bold text-white">
                {unread > 99 ? '99+' : unread}
              </span>
            )}
          </Link>

          <LocaleToggle />
          <ThemeToggle />

          {user ? (
            <button
              onClick={handleLogout}
              className="whitespace-nowrap rounded-full border border-[rgb(var(--line))] px-2.5 py-1.5 text-xs text-[rgb(var(--muted))] sm:text-sm"
            >
              退出
            </button>
          ) : (
            <Link
              href="/login"
              className="whitespace-nowrap rounded-full bg-[rgb(var(--brand))] px-2.5 py-1.5 text-xs font-semibold text-white sm:text-sm"
            >
              登录
            </Link>
          )}
        </div>
      </header>

      {/* 移动端底部标签栏 */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[rgb(var(--line))] bg-[rgb(var(--canvas))]/95 backdrop-blur lg:hidden"
        aria-label="底部导航"
      >
        <div className="mx-auto flex max-w-5xl">
          {MOBILE_TABS.map((tab) => {
            const active = isActive(tab.href);
            return (
              <Link
                key={tab.key}
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] transition-colors ${
                  active ? 'text-[rgb(var(--brand))]' : 'text-[rgb(var(--muted))]'
                }`}
              >
                <span aria-hidden className="text-base leading-none">
                  {tab.icon}
                </span>
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </div>
        {/* 安全区（iPhone 刘海屏） */}
        <div className="h-[env(safe-area-inset-bottom)]" />
      </nav>
    </>
  );
}
