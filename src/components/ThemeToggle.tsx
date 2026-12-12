'use client';

import { useEffect, useState } from 'react';

type Mode = 'light' | 'dark' | 'system';
const KEY = 'frp:theme-mode';

function applyMode(mode: Mode) {
  const root = document.documentElement;
  const prefersDark =
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const dark = mode === 'dark' || (mode === 'system' && prefersDark);
  root.dataset.theme = dark ? 'dark' : '';
  // 阅读主题（sepia）与暗色互斥：切暗色时清掉 sepia
  if (dark) root.dataset.reading = '';
}

/**
 * 主题切换：日间 / 暗色 / 跟随系统
 * 存 localStorage，刷新保持；system 模式监听系统变化。
 */
export function ThemeToggle() {
  const [mode, setMode] = useState<Mode>('system');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    let saved: Mode = 'system';
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === 'light' || raw === 'dark' || raw === 'system') saved = raw;
    } catch {
      /* ignore */
    }
    setMode(saved);
    applyMode(saved);

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (saved === 'system') applyMode('system');
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  function pick(next: Mode) {
    setMode(next);
    applyMode(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* ignore */
    }
  }

  if (!mounted) return <span className="w-8" aria-hidden />;

  const ICON = mode === 'dark' ? '🌙' : mode === 'light' ? '☀️' : '🌗';

  return (
    <button
      onClick={() => pick(mode === 'light' ? 'dark' : mode === 'dark' ? 'system' : 'light')}
      aria-label={`主题：${mode === 'dark' ? '暗色' : mode === 'light' ? '日间' : '跟随系统'}，点击切换`}
      title={`主题：${mode === 'dark' ? '暗色' : mode === 'light' ? '日间' : '跟随系统'}`}
      className="rounded-full px-2 py-1.5 text-sm hover:bg-[rgb(var(--surface))]"
    >
      <span aria-hidden>{ICON}</span>
    </button>
  );
}
