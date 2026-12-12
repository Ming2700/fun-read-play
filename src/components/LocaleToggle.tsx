'use client';

import { useEffect, useState } from 'react';
import { getLocale, setLocale } from '@/lib/client/locale';
import type { Locale } from '@/lib/i18n';

/** 语言切换（中文 / English） */
export function LocaleToggle() {
  const [locale, setLocal] = useState<Locale>('zh-CN');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setLocal(getLocale());
  }, []);

  if (!mounted) return <span className="w-10" aria-hidden />;

  return (
    <button
      onClick={() => setLocale(locale === 'zh-CN' ? 'en' : 'zh-CN')}
      aria-label={locale === 'zh-CN' ? 'Switch to English' : '切换到中文'}
      className="rounded-full px-2 py-1.5 text-xs text-[rgb(var(--muted))] hover:bg-[rgb(var(--surface))]"
    >
      {locale === 'zh-CN' ? '中' : 'EN'}
    </button>
  );
}
