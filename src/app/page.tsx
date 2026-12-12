import Link from 'next/link';
import { listBooks } from '@/modules/reading/repository';
import { listGameMetas } from '@/modules/games/registry';
import { flags } from '@/lib/flags';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const books = listBooks();
  const games = listGameMetas();

  const totalChapters = books.reduce((n, b) => n + b.chapterCount, 0);
  const totalChars = books.reduce((n, b) => n + b.charCount, 0);

  return (
    <div className="space-y-10">
      <section className="animate-fade-up rounded-3xl bg-[rgb(var(--surface))] p-6 shadow-sm sm:p-10">
        <p className="text-sm font-medium text-[rgb(var(--brand))]">玩一局，读一章</p>
        <h1 className="mt-2 text-3xl font-bold leading-tight sm:text-4xl">
          消遣与长读，都不将就
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-[rgb(var(--muted))]">
          三个即开即玩的经典小游戏，两本公有领域的古典小说全文。读一章得积分，玩一局解锁阅读主题。
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/games"
            className="rounded-2xl bg-[rgb(var(--brand))] px-5 py-2.5 text-sm font-semibold text-white transition-transform active:scale-95"
          >
            去玩一局
          </Link>
          <Link
            href="/read"
            className="rounded-2xl border border-[rgb(var(--line))] px-5 py-2.5 text-sm font-semibold"
          >
            打开书架
          </Link>
        </div>
        <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { k: '游戏', v: `${games.length} 个` },
            { k: '书籍', v: `${books.length} 本` },
            { k: '章节', v: `${totalChapters} 章` },
            { k: '字数', v: `${Math.round(totalChars / 10000)} 万字` }
          ].map((s) => (
            <div key={s.k} className="rounded-2xl bg-[rgb(var(--canvas))] px-4 py-3">
              <dt className="text-xs text-[rgb(var(--muted))]">{s.k}</dt>
              <dd className="text-lg font-semibold tabular-nums">{s.v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-xl font-bold">小游戏</h2>
          <Link href="/games" className="text-sm text-[rgb(var(--muted))] hover:underline">
            全部 →
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {games.map((g) => (
            <Link
              key={g.id}
              href={`/games/${g.id}`}
              className="group rounded-3xl bg-[rgb(var(--surface))] p-5 shadow-sm transition-transform hover:-translate-y-0.5"
            >
              <div className="text-2xl" aria-hidden>
                {g.id === '2048' ? '🔢' : g.id === 'snake' ? '🐍' : '🃏'}
              </div>
              <h3 className="mt-3 font-semibold">{g.title}</h3>
              <p className="mt-1 text-sm text-[rgb(var(--muted))]">{g.tagline}</p>
              <span className="mt-3 inline-block text-xs text-[rgb(var(--brand))] opacity-0 transition-opacity group-hover:opacity-100">
                开始 →
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-xl font-bold">书架</h2>
          <Link href="/read" className="text-sm text-[rgb(var(--muted))] hover:underline">
            全部 →
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {books.map((b) => (
            <Link
              key={b.id}
              href={`/read/${b.id}`}
              className="rounded-3xl bg-[rgb(var(--surface))] p-5 shadow-sm transition-transform hover:-translate-y-0.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold">{b.title}</h3>
                  <p className="text-sm text-[rgb(var(--muted))]">
                    {b.author} · {b.dynasty}
                  </p>
                </div>
                <span className="rounded-full bg-[rgb(var(--canvas))] px-2.5 py-1 text-xs text-[rgb(var(--muted))]">
                  公版
                </span>
              </div>
              <p className="mt-2 line-clamp-2 text-sm text-[rgb(var(--muted))]">{b.description}</p>
              <p className="mt-3 text-xs text-[rgb(var(--muted))]">
                {b.chapterCount} 回 · {b.charCount.toLocaleString()} 字
              </p>
            </Link>
          ))}
        </div>
      </section>

      {flags.isOn('daily_challenge') && (
        <section className="rounded-3xl border border-dashed border-[rgb(var(--line))] p-5 text-sm text-[rgb(var(--muted))]">
          每日挑战已开启（实验功能，见 docs/ROADMAP.md）
        </section>
      )}
    </div>
  );
}
