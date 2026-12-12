import type { ReactNode } from 'react';

type Tone = 'neutral' | 'brand' | 'accent' | 'muted';

const TONE: Record<Tone, string> = {
  neutral: 'bg-[rgb(var(--canvas))] text-[rgb(var(--muted))]',
  brand: 'bg-[rgb(var(--brand))]/15 text-[rgb(var(--brand))]',
  accent: 'bg-[rgb(var(--accent))]/15 text-[rgb(var(--accent))]',
  muted: 'bg-[rgb(var(--line))] text-[rgb(var(--muted))]'
};

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: Tone }) {
  return (
    <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold ${TONE[tone]}`}>
      {children}
    </span>
  );
}
