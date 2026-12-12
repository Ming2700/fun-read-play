/**
 * 缓存抽象
 *
 * MVP 提供内存实现（单实例够用）。换 Redis 时实现同一接口即可，
 * 调用方（如章节读取）无需改动。
 *
 * 接入点：src/modules/reading/repository.ts 的 getChapter()
 *
 * 重要限制：内存缓存是**进程内**的。多进程（next dev 的多 worker、
 * PM2 cluster、多实例部署）各自持有一份互不可见、也互不可失效的副本。
 * 因此 scripts/seed.ts 导入后清缓存只影响当前进程；生产要在多实例下
 * 生效，必须换成 Redis（或任意共享实现）并让 delByPrefix 走 SCAN + DEL。
 * 详见 docs/MODULES.md 的 reading 模块说明。
 */
export interface CacheStats {
  /** 当前键数量（含尚未被惰性清理的过期键） */
  size: number;
  hits: number;
  misses: number;
  /** 命中率 = hits / (hits + misses)，保留 3 位小数；无读写记录时为 0 */
  hitRate: number;
}

export interface CacheStore {
  get<T>(key: string): T | undefined;
  set<T>(key: string, value: T, ttlMs?: number): void;
  del(key: string): void;
  /** 前缀批量失效，如章节更新后清 `book:` 下全部 */
  delByPrefix(prefix: string): void;
  stats(): CacheStats;
  /** 清空所有键与命中计数（测试隔离、进程内重置用） */
  reset(): void;
}

interface Entry {
  value: unknown;
  expiresAt: number;
}

/** 命中率保留位数：0.667 这样的三位小数够看，又便于断言 */
function rate(hits: number, misses: number): number {
  const total = hits + misses;
  if (total === 0) return 0;
  return Math.round((hits / total) * 1000) / 1000;
}

export class MemoryCache implements CacheStore {
  private store = new Map<string, Entry>();
  private hits = 0;
  private misses = 0;

  constructor(private readonly defaultTtlMs = 60_000) {}

  get<T>(key: string): T | undefined {
    const hit = this.store.get(key);
    if (!hit) {
      this.misses += 1;
      return undefined;
    }
    if (hit.expiresAt <= Date.now()) {
      this.store.delete(key);
      this.misses += 1;
      return undefined;
    }
    this.hits += 1;
    return hit.value as T;
  }

  set<T>(key: string, value: T, ttlMs?: number): void {
    this.store.set(key, { value, expiresAt: Date.now() + (ttlMs ?? this.defaultTtlMs) });
  }

  del(key: string): void {
    this.store.delete(key);
  }

  delByPrefix(prefix: string): void {
    for (const k of this.store.keys()) {
      if (k.startsWith(prefix)) this.store.delete(k);
    }
  }

  stats(): CacheStats {
    return {
      size: this.store.size,
      hits: this.hits,
      misses: this.misses,
      hitRate: rate(this.hits, this.misses)
    };
  }

  reset(): void {
    this.store.clear();
    this.hits = 0;
    this.misses = 0;
  }
}

/** 默认实例；未来换 Redis 只改这一行 */
export const cache: CacheStore = new MemoryCache();
