import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const VARIANT: Record<Variant, string> = {
  primary: 'bg-[rgb(var(--brand))] text-white hover:brightness-110',
  secondary: 'bg-[rgb(var(--surface))] text-[rgb(var(--ink))] border border-[rgb(var(--line))] hover:bg-[rgb(var(--canvas))]',
  ghost: 'text-[rgb(var(--muted))] hover:bg-[rgb(var(--surface))]',
  danger: 'border border-[rgb(var(--brand))] text-[rgb(var(--brand))] hover:bg-[rgb(var(--brand))]/10'
};

const SIZE: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs rounded-lg',
  md: 'h-10 px-4 text-sm rounded-xl',
  lg: 'h-12 px-6 text-base rounded-2xl'
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  children: ReactNode;
}

/**
 * 基础按钮
 *
 * - 统一 focus-visible 焦点环（无障碍）
 * - loading 时禁用并显示「处理中」，防止重复提交
 * - disabled 与 loading 视觉一致
 */
export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <button
      {...rest}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-all active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--accent))] ${VARIANT[variant]} ${SIZE[size]} ${className}`}
    >
      {loading ? '处理中…' : children}
    </button>
  );
}
