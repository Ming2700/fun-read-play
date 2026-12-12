'use client';

import type { ReactNode } from 'react';

/**
 * 三态组件：加载 / 空 / 错误
 *
 * 统一视觉与语义，避免每个页面各写一套。
 * - 加载：role="status" + aria-live，屏幕阅读器能感知
 * - 空：给引导动作，不是干巴巴一句话
 * - 错误：给重试按钮
 */

export function Loading({ label = '加载中…' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 py-10 text-sm text-[rgb(var(--muted))]"
    >
      <span
        aria-hidden
        className="h-4 w-4 animate-spin rounded-full border-2 border-[rgb(var(--line))] border-t-[rgb(var(--brand))]"
      />
      {label}
    </div>
  );
}

export function Empty({
  icon = '📭',
  title,
  hint,
  action
}: {
  icon?: string;
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-[rgb(var(--surface))] px-4 py-10 text-center">
      <div className="text-3xl" aria-hidden>
        {icon}
      </div>
      <p className="mt-2 text-sm font-medium">{title}</p>
      {hint && <p className="mt-1 text-xs text-[rgb(var(--muted))]">{hint}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className="rounded-2xl bg-[rgb(var(--brand))]/10 px-4 py-6 text-center">
      <div className="text-2xl" aria-hidden>
        ⚠️
      </div>
      <p className="mt-2 text-sm text-[rgb(var(--brand))]">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-3 rounded-full border border-[rgb(var(--brand))] px-4 py-1.5 text-sm font-semibold text-[rgb(var(--brand))]"
        >
          重试
        </button>
      )}
    </div>
  );
}

/** 骨架屏：列表场景 */
export function SkeletonList({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-xl bg-[rgb(var(--surface))]" />
      ))}
    </div>
  );
}
