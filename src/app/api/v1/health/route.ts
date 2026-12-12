import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { cache } from '@/lib/cache';
import { logger, newRequestId } from '@/lib/logger';
import { ok, guard, rateLimit } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const VERSION = process.env.npm_package_version || '0.1.0';
const STARTED_AT = Date.now();

interface DbCheck {
  ok: boolean;
  latencyMs: number;
  error?: string;
}

function checkDb(): DbCheck {
  const t0 = Date.now();
  try {
    queryOne<{ n: number }>('SELECT 1 AS n');
    return { ok: true, latencyMs: Date.now() - t0 };
  } catch (e) {
    return { ok: false, latencyMs: Date.now() - t0, error: (e as Error).message };
  }
}

/**
 * 健康检查
 *
 * 默认（liveness）：只回报进程存活与基本信息，不查库 —— 反代可高频探测
 * ?deep=1（readiness）：额外检查数据库连通与延迟，失败返回 503 —— 用于部署后验收与告警
 *              同时回报缓存统计，用来判断章节读取是否真的命中缓存（见 docs/MODULES.md）
 */
export async function GET(req: Request) {
  return guard(async () => healthInner(req), { route: 'health' });
}

async function healthInner(req: Request) {
  // 健康检查不限流（反代可能高频探测）
  const url = new URL(req.url);
  const deep = url.searchParams.get('deep') === '1';
  const requestId = newRequestId();

  const base = {
    status: 'ok',
    version: VERSION,
    uptimeSec: Math.round((Date.now() - STARTED_AT) / 1000),
    time: new Date().toISOString(),
    requestId
  };

  if (!deep) {
    return ok(base);
  }

  const db = checkDb();
  const cacheStats = cache.stats();
  const log = logger.child({ module: 'health', requestId });

  if (!db.ok) {
    log.error('readiness failed', { code: 'db_unavailable', err: db.error, latencyMs: db.latencyMs });
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'db_unavailable',
          message: '数据库不可用',
          details: { db }
        }
      },
      { status: 503, headers: { 'x-request-id': requestId } }
    );
  }

  // 慢查询标记：健康检查本身超过 200ms 说明 DB 有问题
  if (db.latencyMs > 200) log.warn('slow db probe', { latencyMs: db.latencyMs });

  return ok({
    ...base,
    checks: { db },
    cache: {
      size: cacheStats.size,
      hits: cacheStats.hits,
      misses: cacheStats.misses,
      hitRate: cacheStats.hitRate
    }
  });
}
