'use client';

import { useEffect, useState } from 'react';
import type { GameDefinition, Difficulty } from '@/modules/games/types';
import { clientApi, getReaderId } from '@/lib/client/reader';

interface Props {
  game: {
    id: string;
    title: string;
    difficulties: Difficulty[];
    basePoints: number;
  };
  Component: GameDefinition['Component'];
}

interface SubmitResult {
  earnedPoints: boolean;
  balance: number;
  unlocked: { id: string; title: string; icon: string }[];
}

export function GameHost({ game, Component }: Props) {
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [toast, setToast] = useState<string | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [playerLabel, setPlayerLabel] = useState('匿名读者');

  useEffect(() => {
    const id = getReaderId();
    if (id) setPlayerLabel('匿名读者 ' + id.slice(0, 6));
    clientApi.get<{ balance: number }>('/api/v1/points').then((r) => {
      if (r.ok) setBalance(r.data.balance);
    });
  }, []);

  const handleFinish = async (score: number, meta?: Record<string, unknown>) => {
    const res = await clientApi.post<SubmitResult>('/api/v1/scores', {
      gameId: game.id,
      score,
      difficulty,
      meta
    });
    if (!res.ok) {
      setToast('成绩保存失败：' + res.error.message);
      return;
    }
    setBalance(res.data.balance);
    const parts = [`本局 ${score} 分已记录`];
    if (res.data.earnedPoints) parts.push('积分 +已入账');
    if (res.data.unlocked.length) {
      parts.push(`解锁成就：${res.data.unlocked.map((u) => u.icon + u.title).join('、')}`);
    }
    setToast(parts.join(' · '));
    window.setTimeout(() => setToast(null), 4000);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-[rgb(var(--muted))]">难度</span>
        {game.difficulties.map((d) => (
          <button
            key={d}
            onClick={() => setDifficulty(d)}
            className={`rounded-full px-3 py-1 text-sm transition-colors ${
              difficulty === d
                ? 'bg-[rgb(var(--ink))] text-[rgb(var(--canvas))]'
                : 'bg-[rgb(var(--surface))] text-[rgb(var(--muted))]'
            }`}
            aria-pressed={difficulty === d}
          >
            {d === 'easy' ? '简单' : d === 'hard' ? '困难' : '普通'}
          </button>
        ))}
        <span className="ml-auto text-xs text-[rgb(var(--muted))]">
          {playerLabel}
          {balance !== null && ` · 积分 ${balance}`}
        </span>
      </div>

      <Component difficulty={difficulty} onFinish={handleFinish} playerLabel={playerLabel} />

      {toast && (
        <div
          role="status"
          className="animate-pop rounded-2xl bg-[rgb(var(--ink))] px-4 py-3 text-sm text-[rgb(var(--canvas))]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
