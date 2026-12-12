'use client';

// 显式 import React：vitest 的 esbuild 走 classic JSX 转换，需要 React 在作用域内（Next 会 tree-shake）
import React, { useEffect, useState } from 'react';

/**
 * 顶部细进度条：纯展示，随窗口滚动更新。
 *
 * 只读 DOM 的滚动量，不写 localStorage、不发请求、不改变页面状态，
 * 因此可以安全地放在任何阅读页顶部。
 */
export interface ProgressBarProps {
  /** 额外类名（例如需要更低层级时传 z-10） */
  className?: string;
}

export default function ProgressBar({ className = '' }: ProgressBarProps) {
  const [percent, setPercent] = useState(0);

  useEffect(() => {
    const measure = (): void => {
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      const scrollTop = window.scrollY;
      const ratio = scrollable > 0 ? scrollTop / scrollable : 0;
      const next = Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0;
      setPercent(Math.round(next * 100));
    };

    measure();
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);

    return () => {
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, []);

  return (
    <div
      role="progressbar"
      aria-label="阅读进度"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={`pointer-events-none fixed inset-x-0 top-0 z-20 h-0.5 bg-transparent ${className}`.trim()}
    >
      <div
        className="h-full bg-[rgb(var(--brand))] transition-[width] duration-150 ease-out"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
