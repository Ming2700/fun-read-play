'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { clientApi } from '@/lib/client/reader';

interface Row {
  rank: number;
  readerId: string;
  displayName: string | null;
  score: number;
  achievedAt: string;
}

const GAMES = [
  { id: '', label: '总分' },
  { id: '2048', label: '2048' },
  { id: 'snake', label: '贪吃蛇' },
  { id: 'memory', label: '记忆翻牌' }
];

function shortName(id: string): string {
  return id.length > 10 ? `${id.slice(0, 6)}…${id.slice(-3)}` : id;
}

export default function LeaderboardPage() {
  const [game, setGame] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [myRank, setMyRank] = useState<number | null>(null);
  const [disabled, setDisabled] = useState(false);

  useEffect(() => {
    setRows(null);
    const qs = game ? `?game=${game}` : '';
    clientApi.get<{ rows: Row[]; myRank: number | null }>(`/api/v1/leaderboard${qs}`).then((r) => {
      if (r.ok) {
        setRows(r.data.rows);
        setMyRank(r.data.myRank);
      } else if (r.error.code === 'not_found') {
        setDisabled(true);
      } else {
        setRows([]);
      }
    });
  }, [game]);

  if (disabled) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <div className="text-4xl" aria-hidden>
          🔧
        </div>
        <h1 className="mt-3 text-xl font-bold">排行榜尚未开放</h1>
        <p className="mt-2 text-sm text-[rgb(var(--muted))]">该功能仍在开发中，敬请期待。</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold">排行榜</h1>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">
          每人取最高分 · 异常分数不进榜{myRank ? ` · 我的排名第 ${myRank}` : ''}
        </p>
      </header>

      <div className="flex gap-2">
        {GAMES.map((g) => (
          <button
            key={g.id}
            onClick={() => setGame(g.id)}
            aria-pressed={game === g.id}
            className={`rounded-full px-4 py-1.5 text-sm transition-colors ${
              game === g.id
                ? 'bg-[rgb(var(--ink))] text-[rgb(var(--canvas))]'
                : 'border border-[rgb(var(--line))] text-[rgb(var(--muted))]'
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      {rows === null ? (
        <div className="py-10 text-center text-sm text-[rgb(var(--muted))]">加载中…</div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl bg-[rgb(var(--surface))] px-4 py-10 text-center">
          <div className="text-3xl" aria-hidden>
            🏅
          </div>
          <p className="mt-2 text-sm text-[rgb(var(--muted))]">还没有成绩</p>
          <Link
            href="/games"
            className="mt-3 inline-block rounded-full bg-[rgb(var(--brand))] px-4 py-1.5 text-sm font-semibold text-white"
          >
            去玩一局
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl bg-[rgb(var(--surface))]">
          {rows.map((r) => (
            <div
              key={r.readerId}
              className="flex items-center gap-3 border-b border-[rgb(var(--line))] px-4 py-2.5 last:border-0"
            >
              <span
                className={`w-7 text-center text-sm font-bold tabular-nums ${
                  r.rank <= 3 ? 'text-[rgb(var(--brand))]' : 'text-[rgb(var(--muted))]'
                }`}
              >
                {r.rank}
              </span>
              <span className="flex-1 truncate text-sm">
                {r.displayName ?? shortName(r.readerId)}
              </span>
              <span className="text-sm font-semibold tabular-nums">{r.score.toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}

      <p className="rounded-2xl border border-dashed border-[rgb(var(--line))] p-4 text-xs text-[rgb(var(--muted))]">
        分数经服务端上界校验（各游戏理论上限不同），耗时过短或超出上限的记录会被标记并排除在榜单外。
      </p>
    </div>
  );
}
