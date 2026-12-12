import { NextResponse } from 'next/server';
import { render, metrics } from '@/lib/metrics';
import { queryOne } from '@/lib/db';
import { cache } from '@/lib/cache';
import { stats as rateStats } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Prometheus 指标端点
 *
 * 安全：
 * - 生产环境需带 token（?token= 或 Authorization: Bearer）才可访问
 *   token 由 METRICS_TOKEN 配置；未配置时仅允许内网访问（由反代控制）
 * - 不暴露任何用户数据，只有聚合计数
 */
export async function GET(req: Request) {
  const expected = process.env.METRICS_TOKEN;
  if (expected) {
    const url = new URL(req.url);
    const provided =
      url.searchParams.get('token') ??
      req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ??
      '';
    if (provided !== expected) {
      return new NextResponse('forbidden', { status: 403 });
    }
  }

  try {
    // 实时聚合（量小，每次抓取时算一次即可）
    const books = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM books');
    const chapters = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM chapters');
    const users = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM users');
    const readers = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM readers');

    metrics.contentCounts(books?.n ?? 0, chapters?.n ?? 0);
    metrics.peopleCounts(users?.n ?? 0, readers?.n ?? 0);

    const cs = cache.stats();
    const total = cs.hits + cs.misses;
    metrics.cacheStats(cs.size, total > 0 ? cs.hits / total : 0);
  } catch (e) {
    logger.child({ module: 'metrics' }).warn('aggregate failed', { err: e });
  }

  const body = render();
  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}
