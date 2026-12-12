'use client';

import { DEFAULT_LOCALE, messages, type Locale } from '@/lib/i18n';

const KEY = 'frp:locale';

export function getLocale(): Locale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === 'zh-CN' || raw === 'en') return raw;
  } catch {
    /* ignore */
  }
  return DEFAULT_LOCALE;
}

export function setLocale(locale: Locale): void {
  try {
    localStorage.setItem(KEY, locale);
  } catch {
    /* ignore */
  }
  // 刷新以让服务端渲染也用新语言（MVP 简单方案）
  if (typeof window !== 'undefined') window.location.reload();
}

export function useMessages() {
  return messages(getLocale());
}
