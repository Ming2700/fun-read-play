'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { clientApi, getReaderId } from '@/lib/client/reader';

interface Achievement { id: string; title: string; description: string; icon: string; unlocked: boolean }
interface PointsData { balance: number; history: { id: number; delta: number; reason: string; createdAt: string }[] }

interface FavoriteItem {
  bookId: string;
  bookTitle: string | null;
  author: string | null;
  chapterCount: number | null;
  createdAt: string;
}

interface BookmarkItem {
  id: number;
  bookId: string;
  bookTitle: string | null;
  chapterIdx: number;
  chapterTitle: string | null;
  note: string | null;
  createdAt: string;
}

interface ScoreItem {
  id: number;
  gameId: string;
  gameTitle: string;
  score: number;
  meta: Record<string, unknown> | null;
  createdAt: string;
}

interface HistoryItem {
  bookId: string;
  bookTitle: string | null;
  author: string | null;
  chapterIdx: number;
  chapterTitle: string | null;
  totalChapters: number | null;
  percent: number;
  updatedAt: string;
}

export default function ProfilePage() {
  const [readerId, setReaderId] = useState('');
  const [points, setPoints] = useState<PointsData | null>(null);
  const [ach, setAch] = useState<{ achievements: Achievement[]; unlockedCount: number } | null>(null);
  const [history, setHistory] = useState<HistoryItem[] | null>(null);
  const [scores, setScores] = useState<ScoreItem[] | null>(null);
  const [favorites, setFavorites] = useState<FavoriteItem[] | null>(null);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[] | null>(null);

  useEffect(() => {
    setReaderId(getReaderId());
    Promise.all([
      clientApi.get<PointsData>('/api/v1/points'),
      clientApi.get<{ achievements: Achievement[]; unlockedCount: number }>('/api/v1/achievements'),
      clientApi.get<HistoryItem[]>('/api/v1/progress'),
      clientApi.get<ScoreItem[]>('/api/v1/scores'),
      clientApi.get<FavoriteItem[]>('/api/v1/favorites'),
      clientApi.get<BookmarkItem[]>('/api/v1/bookmarks')
    ]).then(([p, a, h, sc, fv, bm]) => {
      if (p.ok) setPoints(p.data);
      if (a.ok) setAch(a.data);
      setHistory(h.ok ? h.data : []);
      setScores(sc.ok ? sc.data : []);
      setFavorites(fv.ok ? fv.data : []);
      setBookmarks(bm.ok ? bm.data : []);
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
        <h2 className="mb-3 text-lg font-bold">阅读历史</h2>
        {history === null ? (
          <div className="rounded-2xl bg-[rgb(var(--surface))] px-4 py-6 text-sm text-[rgb(var(--muted))]">
            加载中…
          </div>
        ) : history.length === 0 ? (
          <div className="rounded-2xl bg-[rgb(var(--surface))] px-4 py-8 text-center">
            <p className="text-sm text-[rgb(var(--muted))]">还没有阅读记录</p>
            <Link
              href="/read"
              className="mt-3 inline-block rounded-full bg-[rgb(var(--brand))] px-4 py-1.5 text-sm font-semibold text-white"
            >
              去书架挑一本
            </Link>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl bg-[rgb(var(--surface))]">
            {history.map((h) => (
              <Link
                key={h.bookId}
                href={`/read/${h.bookId}/${h.chapterIdx}`}
                className="block border-b border-[rgb(var(--line))] px-4 py-3 last:border-0 hover:bg-[rgb(var(--canvas))]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {h.bookTitle ?? h.bookId}
                      <span className="ml-1.5 text-xs font-normal text-[rgb(var(--muted))]">
                        {h.author}
                      </span>
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[rgb(var(--muted))]">
                      {h.chapterTitle ?? `第 ${h.chapterIdx} 回`}
                      {h.totalChapters ? ` · 共 ${h.totalChapters} 回` : ''}
                    </p>
                  </div>
                  <span className="flex-none text-xs text-[rgb(var(--muted))]">
                    {Math.round(h.percent * 100)}%
                  </span>
                </div>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-[rgb(var(--line))]">
                  <div
                    className="h-full rounded-full bg-[rgb(var(--brand))]"
                    style={{ width: `${Math.max(4, Math.round(h.percent * 100))}%` }}
                  />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">我的收藏</h2>
        {favorites === null ? (
          <div className="rounded-2xl bg-[rgb(var(--surface))] px-4 py-6 text-sm text-[rgb(var(--muted))]">
            加载中…
          </div>
        ) : favorites.length === 0 ? (
          <div className="rounded-2xl bg-[rgb(var(--surface))] px-4 py-6 text-center text-sm text-[rgb(var(--muted))]">
            还没有收藏，去书籍目录点「☆ 收藏」
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {favorites.map((f) => (
              <Link
                key={f.bookId}
                href={`/read/${f.bookId}`}
                className="rounded-2xl bg-[rgb(var(--surface))] p-4 hover:bg-[rgb(var(--canvas))]"
              >
                <p className="font-medium">{f.bookTitle ?? f.bookId}</p>
                <p className="mt-0.5 text-xs text-[rgb(var(--muted))]">
                  {f.author}
                  {f.chapterCount ? ` · ${f.chapterCount} 回` : ''}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">书签</h2>
        {bookmarks === null ? (
          <div className="rounded-2xl bg-[rgb(var(--surface))] px-4 py-6 text-sm text-[rgb(var(--muted))]">
            加载中…
          </div>
        ) : bookmarks.length === 0 ? (
          <div className="rounded-2xl bg-[rgb(var(--surface))] px-4 py-6 text-center text-sm text-[rgb(var(--muted))]">
            还没有书签，阅读时点「🔖 加书签」
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl bg-[rgb(var(--surface))]">
            {bookmarks.map((b) => (
              <Link
                key={b.id}
                href={`/read/${b.bookId}/${b.chapterIdx}`}
                className="block border-b border-[rgb(var(--line))] px-4 py-2.5 text-sm last:border-0 hover:bg-[rgb(var(--canvas))]"
              >
                <span className="text-[rgb(var(--muted))]">{b.bookTitle ?? b.bookId}</span>
                <span className="mx-1.5 text-[rgb(var(--line))]">·</span>
                <span>{b.chapterTitle ?? `第 ${b.chapterIdx} 回`}</span>
                {b.note && <span className="ml-2 text-xs text-[rgb(var(--muted))]">（{b.note}）</span>}
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">游戏记录</h2>
        {scores === null ? (
          <div className="rounded-2xl bg-[rgb(var(--surface))] px-4 py-6 text-sm text-[rgb(var(--muted))]">
            加载中…
          </div>
        ) : scores.length === 0 ? (
          <div className="rounded-2xl bg-[rgb(var(--surface))] px-4 py-8 text-center">
            <p className="text-sm text-[rgb(var(--muted))]">还没有游戏记录</p>
            <Link
              href="/games"
              className="mt-3 inline-block rounded-full bg-[rgb(var(--brand))] px-4 py-1.5 text-sm font-semibold text-white"
            >
              去玩一局
            </Link>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl bg-[rgb(var(--surface))]">
            {scores.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between border-b border-[rgb(var(--line))] px-4 py-2.5 text-sm last:border-0"
              >
                <span className="text-[rgb(var(--muted))]">{s.gameTitle}</span>
                <span className="flex items-center gap-3">
                  <span className="font-medium tabular-nums">{s.score} 分</span>
                  <span className="text-xs text-[rgb(var(--muted))]">
                    {new Date(s.createdAt).toLocaleString('zh-CN', { hour12: false })}
                  </span>
                </span>
              </div>
            ))}
          </div>
        )}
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
        <h2 className="mb-3 text-lg font-bold">账号与数据</h2>
        <Link
          href="/me/account"
          className="block rounded-2xl bg-[rgb(var(--surface))] px-4 py-3 text-sm hover:bg-[rgb(var(--canvas))]"
        >
          导出数据 / 删除账号 →
        </Link>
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
