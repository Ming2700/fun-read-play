'use client';

import { getGameComponent } from '@/modules/games/components';
import { getGameMeta } from '@/modules/games/metas';
import { GameHost } from './games/GameHost';

export function GameLoader({ slug }: { slug: string }) {
  const meta = getGameMeta(slug);
  const Component = getGameComponent(slug);

  if (!meta || !Component) {
    return (
      <div className="rounded-2xl border border-[rgb(var(--line))] p-6 text-sm text-[rgb(var(--muted))]">
        这个游戏不存在或已下线。
      </div>
    );
  }
  return <GameHost game={meta} Component={Component} />;
}
