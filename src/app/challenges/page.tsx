'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { clientApi } from '@/lib/client/reader';

interface Challenge {
  id: number;
  day: string;
  kind: 'game' | 'reading';
  title: string;
  description: string | null;
  gameId: string | null;
  target: number;
  reward: number;
  best: number;
  completed: boolean;
}

export default function ChallengesPage() {
  const [data, setData] = useState<{ challenges: Challenge[]; completedCount: number } | null>(null);
  const [disabled, setDisabled] = useState(false);

  useEffect(() => {
    clientApi.get<{ day: string; challenges: Challenge[]; completedCount: number }>('/api/v1/challenges').then((r) => {
      if (r.ok) setData(r.data);
      else if (r.error.code === 'not_found') setDisabled(true);
      else setData({ challenges: [], completedCount: 0 });
    });
  }, []);

  if (disabled) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <div className="text-4xl" aria-hidden>
          🔧
        </div>
        <h1 className="mt-3 text-xl font-bold">每日挑战尚未开放</h1>
        <p className="mt-2 text-sm text-[rgb(var(--muted))]">该功能仍在开发中。</p>
      </div>
    );
  }

  if (!data) {
    return <div className="py-10 text-center text-sm text-[rgb(var(--muted))]">加载中…</div>;
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold">每日挑战</h1>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">
          每天 0 点更新 · 已完成 {data.completedCount}/{data.challenges.length}
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        {data.challenges.map((c) => {
          const pct = Math.min(100, Math.round((c.best / c.target) * 100));
          return (
            <div
              key={c.id}
              className={`rounded-3xl p-5 ${
                c.completed ? 'bg-[rgb(var(--surface))] ring-1 ring-[rgb(var(--accent))]/40' : 'bg-[rgb(var(--surface))]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-semibold">{c.title}</h2>
                  <p className="mt-0.5 text-xs text-[rgb(var(--muted))]">{c.description}</p>
                </div>
                <span className="flex-none rounded-full bg-[rgb(var(--canvas))] px-2 py-0.5 text-[11px] text-[rgb(var(--muted))]">
                  +{c.reward}
                </span>
              </div>

              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[rgb(var(--line))]">
                <div
                  className={`h-full rounded-full ${c.completed ? 'bg-[rgb(var(--accent))]' : 'bg-[rgb(var(--brand))]'}`}
                  style={{ width: `${Math.max(3, pct)}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs text-[rgb(var(--muted))]">
                <span>
                  {c.best} / {c.target}
                </span>
                {c.completed ? (
                  <span className="text-[rgb(var(--accent))]">已完成</span>
                ) : c.kind === 'game' && c.gameId ? (
                  <Link href={`/games/${c.gameId}`} className="text-[rgb(var(--brand))] hover:underline">
                    去挑战 →
                  </Link>
                ) : (
                  <Link href="/read" className="text-[rgb(var(--brand))] hover:underline">
                    去阅读 →
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="rounded-2xl border border-dashed border-[rgb(var(--line))] p-4 text-xs leading-relaxed text-[rgb(var(--muted))]">
        挑战按日期确定性生成，同一天所有人看到同一组；完成由服务端校验（记录 best 与完成时间），
        重复上报不会重复发积分。
      </p>
    </div>
  );
}
