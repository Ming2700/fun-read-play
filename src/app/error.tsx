'use client';

/**
 * 全局错误边界
 *
 * 作用：任何页面渲染异常时兜住，避免整站白屏。
 * 上报：走 /api/v1/health 旁边的客户端上报接口（当前为 logger 记录），
 *      带上 digest 便于与服务端日志关联。
 */
import { useEffect } from 'react';
import Link from 'next/link';

export default function GlobalError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // 结构化上报：不包含用户数据，只带错误摘要与 digest
    try {
      void fetch('/api/v1/client-error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: error.message?.slice(0, 300),
          digest: error.digest,
          path: typeof location !== 'undefined' ? location.pathname : ''
        })
      });
    } catch {
      /* 上报失败不影响兜底 */
    }
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="text-4xl" aria-hidden>
        😵
      </div>
      <h1 className="text-xl font-bold">这个页面出了点问题</h1>
      <p className="text-sm text-[rgb(var(--muted))]">
        已经记录下来了。你可以重试，或者回到首页。
      </p>
      {error.digest && (
        <code className="rounded bg-[rgb(var(--surface))] px-2 py-1 text-xs text-[rgb(var(--muted))]">
          错误编号 {error.digest}
        </code>
      )}
      <div className="flex gap-3">
        <button
          onClick={reset}
          className="rounded-2xl bg-[rgb(var(--brand))] px-5 py-2 text-sm font-semibold text-white"
        >
          重试
        </button>
        <Link
          href="/"
          className="rounded-2xl border border-[rgb(var(--line))] px-5 py-2 text-sm font-semibold"
        >
          回首页
        </Link>
      </div>
    </div>
  );
}
