/**
 * 限流（应用层，单实例内存实现）
 *
 * 算法：滑动窗口计数（比固定窗口更平滑，实现也简单）。
 * 多实例部署时各实例独立计数，实际阈值 = 配置值 × 实例数；
 * 要精确全局限流需换 Redis（实现同一接口即可，见 docs/EXTENSIBILITY.md）。
 *
 * 配置（.env）：
 *   RATE_LIMIT_ENABLED=on|off       默认 on
 *   RATE_LIMIT_WINDOW_MS=60000      默认 1 分钟
 *   RATE_LIMIT_MAX=60               默认 60 次/窗口
 *   RATE_LIMIT_WRITE_MAX=20         写操作默认 20 次/窗口
 */
import { logger } from './logger';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();

function enabled(): boolean {
  return (process.env.RATE_LIMIT_ENABLED ?? 'on') !== 'off';
}

function windowMs(): number {
  return Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000);
}

function maxFor(kind: 'read' | 'write'): number {
  const key = kind === 'write' ? 'RATE_LIMIT_WRITE_MAX' : 'RATE_LIMIT_MAX';
  return Number(process.env[key] || (kind === 'write' ? 20 : 60));
}

/**
 * 检查并记账
 * @param key 通常 `ip:<addr>:<kind>` 或 `reader:<id>:<action>`
 */
export function check(key: string, kind: 'read' | 'write' = 'read'): RateLimitResult {
  if (!enabled()) return { allowed: true, remaining: Number.MAX_SAFE_INTEGER, retryAfterMs: 0 };

  const now = Date.now();
  const win = windowMs();
  const limit = maxFor(kind);

  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = { timestamps: [] };
    buckets.set(key, bucket);
  }

  // 清理窗口外的记录
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < win);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0]!;
    const retryAfterMs = Math.max(0, win - (now - oldest));
    logger.child({ module: 'rate-limit' }).warn('rate limited', {
      code: 'rate_limited',
      key,
      kind,
      limit,
      windowMs: win
    });
    return { allowed: false, remaining: 0, retryAfterMs };
  }

  bucket.timestamps.push(now);
  return { allowed: true, remaining: limit - bucket.timestamps.length, retryAfterMs: 0 };
}

/** 测试与运维用：清空计数 */
export function reset(): void {
  buckets.clear();
}

/** 统计当前活跃桶数量（健康检查用） */
export function stats(): { buckets: number } {
  return { buckets: buckets.size };
}

/** 从请求里取客户端 IP（反代需设置 X-Forwarded-For） */
export function clientIp(req: Request): string {
  const xff = req.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0]!.trim();
  return req.headers.get('x-real-ip') ?? 'unknown';
}
