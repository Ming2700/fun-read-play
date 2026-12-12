import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Fun Read Play',
  description: '小游戏与公版古典小说阅读站'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
