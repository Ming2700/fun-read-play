/**
 * 缓存抽象
 *
 * MVP 提供内存实现（单实例够用）。换 Redis 时实现同一接口即可，
 * 调用方（如章节读取）无需改动。
 *
 * 接入点：src/modules/reading/repository.ts 的 getChapter()
 */
export interface CacheStore {
  get<T>(key: string): T | undefined;
  set<T>(key: string, value: T, ttlMs?: number): void;
  del(key: string): void;
  /** 前缀批量失效，如章节更新后清 `book:` 下全部 */
  delByPrefix(prefix: string): void;
  stats(): { size: number; hits: number; misses: number };
}

interface Entry {
  value: unknown;
  expiresAt: number;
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

  stats() {
    return { size: this.store.size, hits: this.hits, misses: this.misses };
  }
}

/** 默认实例；未来换 Redis 只改这一行 */
export const cache: CacheStore = new MemoryCache();
