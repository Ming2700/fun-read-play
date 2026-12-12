'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { clientApi } from '@/lib/client/reader';

type Theme = 'light' | 'sepia' | 'dark';

const THEMES: { id: Theme; label: string }[] = [
  { id: 'light', label: '日间' },
  { id: 'sepia', label: '护眼' },
  { id: 'dark', label: '夜间' }
];

export default function SettingsPage() {
  const [theme, setTheme] = useState<Theme>('light');
  const [fontSize, setFontSize] = useState(17);
  const [difficulty, setDifficulty] = useState<'easy' | 'normal' | 'hard'>('normal');
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    clientApi
      .get<{ preferences: Record<string, string> }>('/api/v1/preferences')
      .then((r) => {
        if (r.ok) {
          const p = r.data.preferences;
          if (p.theme === 'light' || p.theme === 'sepia' || p.theme === 'dark') setTheme(p.theme);
          if (p.fontSize) setFontSize(Number(p.fontSize));
          if (p.gameDifficulty === 'easy' || p.gameDifficulty === 'normal' || p.gameDifficulty === 'hard') {
            setDifficulty(p.gameDifficulty);
          }
        }
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  // 预览：立即应用主题
  useEffect(() => {
    document.documentElement.dataset.reading = theme === 'sepia' ? 'sepia' : '';
    document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : '';
  }, [theme]);

  async function save() {
    setSaving(true);
    const res = await clientApi.put<{ changed: number }>('/api/v1/preferences', {
      theme,
      fontSize,
      gameDifficulty: difficulty
    });
    setSaving(false);
    setToast(res.ok ? `已保存（${res.data.changed} 项）` : res.error.message);
    // 同时写本地，未登录时也能生效
    try {
      localStorage.setItem('frp:read:theme', theme);
      localStorage.setItem('frp:read:font', String(fontSize));
    } catch {
      /* ignore */
    }
    setTimeout(() => setToast(''), 2500);
  }

  if (!loaded) {
    return <div className="py-10 text-center text-sm text-[rgb(var(--muted))]">加载中…</div>;
  }

  return (
    <div className="mx-auto max-w-lg space-y-6 py-6">
      <header>
        <h1 className="text-2xl font-bold">设置</h1>
        <p className="mt-1 text-sm text-[rgb(var(--muted))]">
          保存到账号，换设备也保留；未登录时只存本机
        </p>
      </header>

      <section className="space-y-5 rounded-3xl bg-[rgb(var(--surface))] p-5">
        <div>
          <h2 className="text-sm font-semibold">阅读主题</h2>
          <div className="mt-2 flex gap-2">
            {THEMES.map((t) => (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                aria-pressed={theme === t.id}
                className={`rounded-full px-4 py-1.5 text-sm transition-colors ${
                  theme === t.id
                    ? 'bg-[rgb(var(--ink))] text-[rgb(var(--canvas))]'
                    : 'border border-[rgb(var(--line))] text-[rgb(var(--muted))]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <h2 className="text-sm font-semibold">正文字号</h2>
          <div className="mt-2 flex items-center gap-3">
            <button
              onClick={() => setFontSize((f) => Math.max(14, f - 1))}
              className="rounded-lg border border-[rgb(var(--line))] px-3 py-1 text-sm"
              aria-label="减小字号"
            >
              A-
            </button>
            <span className="w-8 text-center text-sm tabular-nums">{fontSize}</span>
            <button
              onClick={() => setFontSize((f) => Math.min(26, f + 1))}
              className="rounded-lg border border-[rgb(var(--line))] px-3 py-1 text-sm"
              aria-label="增大字号"
            >
              A+
            </button>
            <span
              className="ml-3 flex-1 truncate text-[rgb(var(--muted))]"
              style={{ fontSize: `${fontSize}px` }}
            >
              预览：微微音乐
            </span>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-semibold">默认游戏难度</h2>
          <div className="mt-2 flex gap-2">
            {(['easy', 'normal', 'hard'] as const).map((d) => (
              <button
                key={d}
                onClick={() => setDifficulty(d)}
                aria-pressed={difficulty === d}
                className={`rounded-full px-4 py-1.5 text-sm transition-colors ${
                  difficulty === d
                    ? 'bg-[rgb(var(--ink))] text-[rgb(var(--canvas))]'
                    : 'border border-[rgb(var(--line))] text-[rgb(var(--muted))]'
                }`}
              >
                {d === 'easy' ? '简单' : d === 'hard' ? '困难' : '普通'}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-3xl bg-[rgb(var(--surface))] p-5">
        <h2 className="text-sm font-semibold">更多功能</h2>
        <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
          {[
            { href: '/search', label: '🔍 搜索' },
            { href: '/announcements', label: '📢 公告' },
            { href: '/challenges', label: '🎯 每日挑战' },
            { href: '/feedback', label: '💬 反馈' },
            { href: '/notifications', label: '🔔 通知' },
            { href: '/me/account', label: '⚙️ 账号与数据' }
          ].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-xl border border-[rgb(var(--line))] px-3 py-2 text-[rgb(var(--muted))] hover:bg-[rgb(var(--canvas))]"
            >
              {l.label}
            </Link>
          ))}
        </div>
      </section>

      <div className="flex items-center gap-3">
        <button
          onClick={save}
          disabled={saving}
          className="rounded-2xl bg-[rgb(var(--brand))] px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {saving ? '保存中…' : '保存'}
        </button>
        {toast && (
          <span role="status" className="text-sm text-[rgb(var(--muted))]">
            {toast}
          </span>
        )}
      </div>
    </div>
  );
}
