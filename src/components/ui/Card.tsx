import type { ReactNode } from 'react';

export function Card({
  children,
  className = '',
  as: Tag = 'div'
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'article';
}) {
  return (
    <Tag className={`rounded-3xl bg-[rgb(var(--surface))] p-5 shadow-sm ${className}`}>{children}</Tag>
  );
}

export function CardHeader({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-2">
      <h2 className="font-semibold">{title}</h2>
      {hint && <span className="text-xs text-[rgb(var(--muted))]">{hint}</span>}
    </div>
  );
}
