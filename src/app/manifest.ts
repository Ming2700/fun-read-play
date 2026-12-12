import type { MetadataRoute } from 'next';

/**
 * PWA manifest
 *
 * 图标用内联 SVG data URI（无外部文件，避免额外资源与版权问题）。
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Fun Read Play · 玩一局，读一章',
    short_name: 'FunReadPlay',
    description: '小游戏与公版古典小说阅读站',
    start_url: '/',
    display: 'standalone',
    background_color: '#f5f5f7',
    theme_color: '#f5f5f7',
    lang: 'zh-CN',
    orientation: 'portrait',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any'
      }
    ]
  };
}
