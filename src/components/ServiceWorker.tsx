'use client';

import { useEffect } from 'react';

/** 注册 Service Worker（仅生产环境，避免开发时缓存干扰） */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* 注册失败不影响使用 */
    });
  }, []);
  return null;
}
