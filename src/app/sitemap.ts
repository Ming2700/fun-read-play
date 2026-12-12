import type { MetadataRoute } from 'next';
import { listBooks, listChapters } from '@/modules/reading/repository';
import { listPublished } from '@/modules/announcements/repository';
import { listGameMetas } from '@/modules/games/registry';

export const dynamic = 'force-dynamic';

const BASE = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

/** 动态 sitemap：静态页 + 游戏 + 每本书 + 每章 + 公告 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${BASE}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${BASE}/games`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE}/read`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE}/announcements`, lastModified: now, changeFrequency: 'daily', priority: 0.7 },
    { url: `${BASE}/search`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 }
  ];

  const gamePages: MetadataRoute.Sitemap = listGameMetas().map((g) => ({
    url: `${BASE}/games/${g.id}`,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: 0.8
  }));

  const bookPages: MetadataRoute.Sitemap = [];
  for (const book of listBooks()) {
    bookPages.push({
      url: `${BASE}/read/${book.id}`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8
    });
    // 章节量大（220 章），给每章一条但优先级低
    for (const ch of listChapters(book.id)) {
      bookPages.push({
        url: `${BASE}/read/${book.id}/${ch.index}`,
        lastModified: now,
        changeFrequency: 'monthly',
        priority: 0.4
      });
    }
  }

  const announcementPages: MetadataRoute.Sitemap = listPublished(50).map((a) => ({
    url: `${BASE}/announcements/${a.id}`,
    lastModified: a.publishedAt ? new Date(a.publishedAt) : now,
    changeFrequency: 'monthly',
    priority: 0.6
  }));

  return [...staticPages, ...gamePages, ...bookPages, ...announcementPages];
}
