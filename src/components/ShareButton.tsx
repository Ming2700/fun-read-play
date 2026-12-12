'use client';

import { useState } from 'react';

/**
 * 分享：优先用原生 Web Share API（移动端），
 * 不支持则复制链接到剪贴板。
 */
export function ShareButton({ title, text }: { title: string; text?: string }) {
  const [toast, setToast] = useState('');

  async function share() {
    const url = typeof location !== 'undefined' ? location.href : '';
    const payload = { title, text: text ?? title, url };

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share(payload);
        return;
      } catch {
        /* 用户取消或不支持，继续走复制 */
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setToast('链接已复制');
    } catch {
      setToast('复制失败，请手动复制地址栏');
    }
    setTimeout(() => setToast(''), 2200);
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        onClick={share}
        className="rounded-full border border-[rgb(var(--line))] px-4 py-1.5 text-sm text-[rgb(var(--muted))]"
      >
        分享
      </button>
      {toast && (
        <span role="status" className="text-xs text-[rgb(var(--muted))]">
          {toast}
        </span>
      )}
    </span>
  );
}
