'use client';

import { useEffect, useState } from 'react';
import { clientApi, getReaderId } from '@/lib/client/reader';

interface Achievement { id: string; title: string; description: string; icon: string; unlocked: boolean }
interface PointsData { balance: number; history: { id: number; delta: number; reason: string; createdAt: string }[] }

export default function ProfilePage() {
  const [readerId, setReaderId] = useState('');
  const [points, setPoints] = useState<PointsData | null>(null);
  const [ach, setAch] = useState<{ achievements: Achievement[]; unlockedCount: number } | null>(null);

  useEffect(() => {
    setReaderId(getReaderId());
    Promise.all([
      clientApi.get<PointsData>('/api/v1/points'),
      clientApi.get<{ achievements: Achievement[]; unlockedCount: number }>('/api/v1/achievements')
    ]).then(([p, a]) => {
      if (p.ok) setPoints(p.data);
      if (a.ok) setAch(a.data);
    });
  }, []);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">我的</h1>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">
          匿名身份 <code className="rounded bg-[rgb(var(--surface))] px-1.5 py-0.5 text-xs">{readerId || '生成中…'}</code>
          · 不收集任何个人信息
        </p>
      </header>
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl bg-[rgb(var(--surface))] p-5">
          <div className="text-xs text-[rgb(var(--muted))]">积分余额</div>
          <div className="mt-1 text-3xl font-bold tabular-nums">{points?.balance ?? '—'}</div>
        </div>
        <div className="rounded-3xl bg-[rgb(var(--surface))] p-5">
          <div className="text-xs text-[rgb(var(--muted))]">已解锁成就</div>
          <div className="mt-1 text-3xl font-bold tabular-nums">{ach?.unlockedCount ?? '—'}</div>
          <div className="mt-1 text-xs text-[rgb(var(--muted))]">共 {ach?.achievements.length ?? 0} 个</div>
        </div>
        <div className="rounded-3xl bg-[rgb(var(--surface))] p-5">
          <div className="text-xs text-[rgb(var(--muted))]">最近变动</div>
          <div className="mt-1 text-sm text-[rgb(var(--muted))]">
            {points?.history[0] ? `${points.history[0].delta > 0 ? '+' : ''}${points.history[0].delta} · ${points.history[0].reason}` : '还没有记录'}
          </div>
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-lg font-bold">成就</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(ach?.achievements ?? []).map((a) => (
            <div key={a.id} className={`rounded-2xl p-4 ${a.unlocked ? 'bg-[rgb(var(--surface))] ring-1 ring-[rgb(var(--accent))]/40' : 'bg-[rgb(var(--surface))]/50 opacity-60'}`}>
              <div className="flex items-center gap-2">
                <span className="text-xl" aria-hidden>{a.icon}</span>
                <span className="font-medium">{a.title}</span>
                {a.unlocked && <span className="ml-auto text-xs text-[rgb(var(--accent))]">已解锁</span>}
              </div>
              <p className="mt-1 text-xs text-[rgb(var(--muted))]">{a.description}</p>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-lg font-bold">积分流水</h2>
        <div className="overflow-hidden rounded-2xl bg-[rgb(var(--surface))]">
          {(points?.history ?? []).map((h) => (
            <div key={h.id} className="flex items-center justify-between border-b border-[rgb(var(--line))] px-4 py-2.5 text-sm last:border-0">
              <span className="text-[rgb(var(--muted))]">{h.reason}</span>
              <span className="flex items-center gap-3">
                <span className={h.delta > 0 ? 'text-[rgb(var(--accent))]' : 'text-[rgb(var(--muted))]'}>
                  {h.delta > 0 ? '+' : ''}{h.delta}
                </span>
                <span className="text-xs text-[rgb(var(--muted))]">
                  {new Date(h.createdAt).toLocaleString('zh-CN', { hour12: false })}
                </span>
              </span>
            </div>
          ))}
          {points && points.history.length === 0 && (
            <div className="px-4 py-6 text-sm text-[rgb(var(--muted))]">还没有流水，去读一章或玩一局吧。</div>
          )}
        </div>
      </section>
    </div>
  );
}
