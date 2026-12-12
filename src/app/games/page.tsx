import Link from 'next/link';
import { listGameMetas } from '@/modules/games/registry';

export const dynamic = 'force-dynamic';

export default function GamesPage() {
  const games = listGameMetas();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">小游戏</h1>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">
          键盘与触屏都支持，成绩自动记录，最高分存在本机。
        </p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        {games.map((g) => (
          <Link
            key={g.id}
            href={`/games/${g.id}`}
            className="rounded-3xl bg-[rgb(var(--surface))] p-5 shadow-sm transition-transform hover:-translate-y-0.5"
          >
            <div className="flex items-center gap-3">
              <span className="text-2xl" aria-hidden>{g.icon}</span>
              <div>
                <h2 className="font-semibold">{g.title}</h2>
                <p className="text-sm text-[rgb(var(--muted))]">{g.tagline}</p>
              </div>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[rgb(var(--muted))]">{g.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
