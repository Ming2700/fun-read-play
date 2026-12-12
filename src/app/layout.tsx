import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import './globals.css';
import { SiteNav } from '@/components/SiteNav';
import { ServiceWorker } from '@/components/ServiceWorker';

export const metadata: Metadata = {
  title: 'Fun Read Play · 玩一局，读一章',
  description: '小游戏与公版古典小说阅读站：2048、贪吃蛇、记忆翻牌，以及《西游记》《三国演义》全文。',
  applicationName: 'Fun Read Play',
  robots: { index: true, follow: true }
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#f5f5f7'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        {/* 首屏前应用主题，避免暗色用户看到白屏闪烁 */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var m=localStorage.getItem('frp:theme-mode')||'system';var d=m==='dark'||(m==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.dataset.theme='dark';}}catch(e){}})();`
          }}
        />
      </head>
      <body className="min-h-dvh">
        <ServiceWorker />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-[rgb(var(--surface))] focus:px-3 focus:py-2 focus:shadow"
        >
          跳到主要内容
        </a>
        <SiteNav />
        <main id="main" className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 lg:pb-24">
          {children}
        </main>
        <footer className="border-t border-[rgb(var(--line))] py-6 text-center text-xs text-[rgb(var(--muted))]">
          <p>Fun Read Play · 内容均为公有领域作品 · 代码 MIT</p>
          <p className="mt-1.5 flex justify-center gap-3">
            <Link href="/privacy" className="hover:underline">隐私政策</Link>
            <Link href="/terms" className="hover:underline">用户协议</Link>
            <Link href="/announcements" className="hover:underline">公告</Link>
          </p>
        </footer>
      </body>
    </html>
  );
}
