'use client';

/**
 * 三个游戏共用的客户端小工具。
 * 只有 `'use client'` 组件会引用本文件，Server 端不得 import。
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode, TouchEvent } from 'react';

export type SwipeDirection = 'up' | 'down' | 'left' | 'right';

/** 最高分：SSR 首帧为 0，挂载后再读 localStorage，避免水合不一致。 */
export function useHighScore(key: string): [number, (value: number) => void] {
  const [best, setBest] = useState(0);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      const parsed = raw === null ? 0 : Number.parseInt(raw, 10);
      if (Number.isFinite(parsed) && parsed > 0) setBest(parsed);
    } catch {
      // 隐私模式下 localStorage 可能抛错，最高分降级为内存态。
    }
  }, [key]);

  const submit = useCallback(
    (value: number) => {
      setBest((prev) => {
        if (!Number.isFinite(value) || value <= prev) return prev;
        try {
          window.localStorage.setItem(key, String(Math.round(value)));
        } catch {
          // 写失败不影响游戏本身。
        }
        return Math.round(value);
      });
    },
    [key]
  );

  return [best, submit];
}

/** 触屏滑动：位移超过阈值才判定方向，避免误触。 */
export function useSwipe(handler: (dir: SwipeDirection) => void, threshold = 24) {
  const startRef = useRef<{ x: number; y: number } | null>(null);

  const onTouchStart = useCallback((event: TouchEvent<HTMLElement>) => {
    const touch = event.touches[0];
    if (touch) startRef.current = { x: touch.clientX, y: touch.clientY };
  }, []);

  const onTouchEnd = useCallback(
    (event: TouchEvent<HTMLElement>) => {
      const start = startRef.current;
      startRef.current = null;
      if (!start) return;

      const touch = event.changedTouches[0];
      if (!touch) return;

      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

      if (Math.abs(dx) >= Math.abs(dy)) {
        handler(dx > 0 ? 'right' : 'left');
      } else {
        handler(dy > 0 ? 'down' : 'up');
      }
    },
    [handler, threshold]
  );

  return { onTouchStart, onTouchEnd };
}

export function StatChip({
  label,
  value,
  accent = false
}: {
  label: string;
  value: string | number;
  accent?: boolean;
}) {
  return (
    <div className="rounded-xl bg-[rgb(var(--surface))] px-3 py-1.5 text-center shadow-sm">
      <p className="text-[10px] uppercase tracking-wide text-[rgb(var(--muted))]">{label}</p>
      <p
        className={
          accent
            ? 'text-base font-semibold text-[rgb(var(--brand))]'
            : 'text-base font-semibold text-[rgb(var(--ink))]'
        }
      >
        {value}
      </p>
    </div>
  );
}

export function ActionButton({
  children,
  onClick,
  variant = 'primary',
  disabled = false,
  ariaLabel
}: {
  children: ReactNode;
  onClick: () => void;
  variant?: 'primary' | 'ghost';
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const tone =
    variant === 'primary'
      ? 'bg-[rgb(var(--brand))] text-[rgb(var(--surface))]'
      : 'bg-[rgb(var(--surface))] text-[rgb(var(--ink))] ring-1 ring-[rgb(var(--line))]';

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onClick}
      disabled={disabled}
      className={`rounded-full px-4 py-2 text-sm font-medium transition active:scale-95 disabled:opacity-40 ${tone}`}
    >
      {children}
    </button>
  );
}

/** 覆盖层：暂停、结束、通关共用一个实现。 */
export function GameOverlay({
  title,
  detail,
  action,
  onAction,
  secondary,
  onSecondary
}: {
  title: string;
  detail?: string;
  action: string;
  onAction: () => void;
  secondary?: string;
  onSecondary?: () => void;
}) {
  return (
    <div
      role="status"
      className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-2xl bg-[rgb(var(--surface))] p-6 text-center"
    >
      <p className="text-xl font-semibold text-[rgb(var(--ink))]">{title}</p>
      {detail ? <p className="text-sm text-[rgb(var(--muted))]">{detail}</p> : null}
      <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
        <ActionButton onClick={onAction}>{action}</ActionButton>
        {secondary && onSecondary ? (
          <ActionButton variant="ghost" onClick={onSecondary}>
            {secondary}
          </ActionButton>
        ) : null}
      </div>
    </div>
  );
}
