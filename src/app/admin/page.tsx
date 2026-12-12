'use client';

import { useEffect, useState } from 'react';
import { clientApi } from '@/lib/client/reader';

interface Stats {
  content: { books: number; chapters: number };
  people: { users: number; readers: number; recentUsers: number };
  activity: { gameScores: number; recentGames: number; readingProgress: number; favorites: number; notifications: number };
  ops: { announcements: number; auditLogs: number };
}

function Card({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <div className="rounded-2xl bg-[rgb(var(--surface))] p-4">
      <div className="text-xs text-[rgb(var(--muted))]">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
      {hint && <div className="mt-0.5 text-[11px] text-[rgb(var(--muted))]">{hint}</div>}
    </div>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    clientApi.get<Stats>('/api/v1/admin/stats').then((r) => {
      if (r.ok) setStats(r.data);
      else setError(r.error.message);
    });
  }, []);

  if (error) {
    return <div className="rounded-2xl bg-[rgb(var(--surface))] p-6 text-sm text-[rgb(var(--brand))]">{error}</div>;
  }
  if (!stats) {
    return <div className="py-10 text-center text-sm text-[rgb(var(--muted))]">加载中…</div>;
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">仪表盘</h1>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">站点关键数据（近 7 天为增量）</p>
      </header>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-[rgb(var(--muted))]">内容</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Card label="书籍" value={stats.content.books} />
          <Card label="章节" value={stats.content.chapters} />
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-[rgb(var(--muted))]">用户</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Card label="注册用户" value={stats.people.users} hint={`近 7 天 +${stats.people.recentUsers}`} />
          <Card label="匿名读者" value={stats.people.readers} />
          <Card label="通知" value={stats.activity.notifications} />
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-[rgb(var(--muted))]">活跃度</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <Card label="游戏局数" value={stats.activity.gameScores} hint={`近 7 天 +${stats.activity.recentGames}`} />
          <Card label="阅读进度记录" value={stats.activity.readingProgress} />
          <Card label="收藏" value={stats.activity.favorites} />
          <Card label="公告" value={stats.ops.announcements} />
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-[rgb(var(--muted))]">运维</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Card label="审计日志" value={stats.ops.auditLogs} />
        </div>
      </section>
    </div>
  );
}
