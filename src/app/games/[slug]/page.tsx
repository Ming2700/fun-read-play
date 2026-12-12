import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getGameMeta } from '@/modules/games/registry';
import { GameLoader } from '@/components/GameLoader';

export const dynamic = 'force-dynamic';

export default async function GamePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const game = getGameMeta(slug);
  if (!game) notFound();

  return (
    <div className="space-y-6">
      <nav className="text-sm text-[rgb(var(--muted))]">
        <Link href="/games" className="hover:underline">游戏</Link>
        <span className="px-1.5">/</span>
        <span>{game.title}</span>
      </nav>
      <header>
        <h1 className="text-2xl font-bold">{game.title}</h1>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">{game.description}</p>
      </header>
      <GameLoader slug={game.id} />
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-3xl bg-[rgb(var(--surface))] p-5">
          <h2 className="font-semibold">规则</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-[rgb(var(--muted))]">
            {game.rules.map((r) => <li key={r}>{r}</li>)}
          </ol>
        </div>
        <div className="rounded-3xl bg-[rgb(var(--surface))] p-5">
          <h2 className="font-semibold">操作与计分</h2>
          <dl className="mt-2 space-y-2 text-sm text-[rgb(var(--muted))]">
            <div><dt className="font-medium text-[rgb(var(--ink))]">键盘</dt><dd>{game.controls.keyboard}</dd></div>
            <div><dt className="font-medium text-[rgb(var(--ink))]">触屏</dt><dd>{game.controls.touch}</dd></div>
            <div><dt className="font-medium text-[rgb(var(--ink))]">计分</dt><dd>{game.scoring}</dd></div>
          </dl>
        </div>
      </section>
    </div>
  );
}
