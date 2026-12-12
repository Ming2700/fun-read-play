import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react';

const BASE =
  'w-full rounded-xl border border-[rgb(var(--line))] bg-[rgb(var(--canvas))] px-3 py-2 text-sm text-[rgb(var(--ink))] placeholder:text-[rgb(var(--muted))] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[rgb(var(--accent))]';

export function Input({ className = '', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={`${BASE} ${className}`} />;
}

export function Textarea({ className = '', ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} className={`${BASE} ${className}`} />;
}

/** 带 label 的字段包装，保证 a11y（label 与 input 关联） */
export function Field({
  label,
  hint,
  error,
  htmlFor,
  children
}: {
  label: string;
  hint?: string;
  error?: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-sm text-[rgb(var(--muted))]">
        {label}
      </label>
      <div className="mt-1">{children}</div>
      {hint && !error && <p className="mt-1 text-xs text-[rgb(var(--muted))]">{hint}</p>}
      {error && (
        <p role="alert" className="mt-1 text-xs text-[rgb(var(--brand))]">
          {error}
        </p>
      )}
    </div>
  );
}
