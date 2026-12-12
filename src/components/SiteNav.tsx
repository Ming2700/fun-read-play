'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const links = [
  { href: '/', label: '首页' },
  { href: '/games', label: '游戏' },
  { href: '/read', label: '书架' },
  { href: '/profile', label: '我的' }
];

export function SiteNav() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-[rgb(var(--line))] bg-[rgb(var(--canvas))]/85 backdrop-blur">
      <nav className="mx-auto flex w-full max-w-5xl items-center gap-1 px-4 py-3">
        <Link href="/" className="mr-auto flex items-center gap-2 font-semibold">
          <span aria-hidden className="text-lg">
            🎲
          </span>
          <span>Fun Read Play</span>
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
      </nav>
    </header>
  );
}
