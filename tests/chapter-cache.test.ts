/**
 * 章节读取缓存（Phase 1 · 任务 1.1）
 *
 * 覆盖点：
 * 1. 首次读走库、二次读命中（用 spy 统计 queryOne 次数）
 * 2. 不同章节互不串味
 * 3. TTL 过期后重新查库
 * 4. CHAPTER_CACHE=off 时始终查库，且不污染缓存与统计
 * 5. delByPrefix 能清掉章节缓存，且不误伤其它前缀
 * 6. 命中率计算正确（health 的 cache 字段用它）
 * 7. 不存在的章节不写缓存
 * 8. debug 日志带 bookId/chapterIdx/hit
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockQueryOne } = vi.hoisted(() => ({ mockQueryOne: vi.fn() }));

vi.mock('../src/lib/db', () => ({
  queryOne: (...args: unknown[]) => mockQueryOne(...args),
  query: vi.fn(() => []),
  exec: vi.fn(),
  execScript: vi.fn(),
  transaction: vi.fn((fn: () => unknown) => fn()),
  getDb: vi.fn(),
  adapter: { query: vi.fn(), exec: vi.fn(), transaction: vi.fn() }
}));

import {
  CHAPTER_CACHE_PREFIX,
  DEFAULT_CHAPTER_CACHE_TTL_MS,
  chapterCacheKey,
  chapterCacheTtlMs,
  getChapter,
  isChapterCacheEnabled
} from '../src/modules/reading/repository';
import { cache } from '../src/lib/cache';
import { logBuffer, resetLogBuffer } from '../src/lib/logger';
import { GET as healthGET } from '../src/app/api/v1/health/route';

const BOOK_ID = 'xiyouji';

function chapterRow(idx: number) {
  return { idx, title: `第 ${idx} 回`, content: `正文 ${idx}` };
}

/** 默认「库里有的章节」：1–3 回 */
function installDb(available: number[] = [1, 2, 3]) {
  mockQueryOne.mockImplementation((sql: unknown, params: unknown) => {
    const text = String(sql);
    if (!text.includes('FROM chapters')) return { n: 1 }; // 健康检查的 SELECT 1
    const list = (params as unknown[] | undefined) ?? [];
    const [bookId, idx] = list;
    return bookId === BOOK_ID && available.includes(Number(idx)) ? chapterRow(Number(idx)) : null;
  });
}

/** 查库次数（只数章节 SELECT，避免健康检查干扰） */
function chapterQueries(): number {
  return mockQueryOne.mock.calls.filter((call) => String(call[0]).includes('FROM chapters')).length;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

beforeEach(() => {
  mockQueryOne.mockReset();
  installDb();
  cache.reset();
  resetLogBuffer();
  process.env.LOG_LEVEL = 'silent';
  delete process.env.CHAPTER_CACHE;
  delete process.env.CHAPTER_CACHE_TTL_MS;
});

afterEach(() => {
  delete process.env.CHAPTER_CACHE;
  delete process.env.CHAPTER_CACHE_TTL_MS;
  process.env.LOG_LEVEL = 'silent';
});

describe('章节缓存：命中与未命中', () => {
  it('首次读未命中，走库并回填缓存', () => {
    const chapter = getChapter(BOOK_ID, 1);

    expect(chapter).toEqual({ index: 1, title: '第 1 回', content: '正文 1' });
    expect(chapterQueries()).toBe(1);
    expect(cache.stats()).toMatchObject({ size: 1, hits: 0, misses: 1 });
    expect(cache.get<unknown>(chapterCacheKey(BOOK_ID, 1))).toEqual(chapter);
  });

  it('二次读命中，不再查库', () => {
    const first = getChapter(BOOK_ID, 2);
    const second = getChapter(BOOK_ID, 2);

    expect(second).toEqual(first);
    expect(chapterQueries()).toBe(1);
    expect(cache.stats()).toMatchObject({ size: 1, hits: 1, misses: 1 });
  });

  it('缓存 key 形如 chapter:{bookId}:{idx}', () => {
    expect(chapterCacheKey(BOOK_ID, 7)).toBe('chapter:xiyouji:7');
    expect(CHAPTER_CACHE_PREFIX).toBe('chapter:');

    getChapter(BOOK_ID, 3);
    expect(cache.get<unknown>('chapter:xiyouji:3')).toBeTruthy();
    expect(cache.get<unknown>('chapter:xiyouji:1')).toBeUndefined();
  });

  it('不同章节各自缓存，互不串味', () => {
    const a = getChapter(BOOK_ID, 1);
    const b = getChapter(BOOK_ID, 2);
    const aAgain = getChapter(BOOK_ID, 1);
    const bAgain = getChapter(BOOK_ID, 2);

    expect(aAgain).toEqual(a);
    expect(bAgain).toEqual(b);
    expect(a?.content).not.toBe(b?.content);
    expect(chapterQueries()).toBe(2);
  });

  it('不存在的章节返回 null，且不写缓存（避免残留「查不到」的假结果）', () => {
    expect(getChapter(BOOK_ID, 99)).toBeNull();
    expect(getChapter(BOOK_ID, 99)).toBeNull();

    expect(chapterQueries()).toBe(2);
    expect(cache.stats()).toMatchObject({ size: 0 });
  });
});

describe('章节缓存：TTL', () => {
  it('TTL 过期后重新查库', async () => {
    process.env.CHAPTER_CACHE_TTL_MS = '15';
    getChapter(BOOK_ID, 1);
    getChapter(BOOK_ID, 1);
    expect(chapterQueries()).toBe(1);

    await sleep(40);

    getChapter(BOOK_ID, 1);
    expect(chapterQueries()).toBe(2);
    expect(cache.stats()).toMatchObject({ hits: 1, misses: 2 });
  });

  it('默认 TTL 为 5 分钟，非法配置回退默认值', () => {
    expect(DEFAULT_CHAPTER_CACHE_TTL_MS).toBe(300_000);
    expect(chapterCacheTtlMs()).toBe(300_000);

    process.env.CHAPTER_CACHE_TTL_MS = '120000';
    expect(chapterCacheTtlMs()).toBe(120_000);

    for (const bad of ['', 'abc', '0', '-5', 'Infinity']) {
      process.env.CHAPTER_CACHE_TTL_MS = bad;
      expect(chapterCacheTtlMs()).toBe(DEFAULT_CHAPTER_CACHE_TTL_MS);
    }
  });

  it('默认 TTL 内的第二次读命中', () => {
    getChapter(BOOK_ID, 1);
    getChapter(BOOK_ID, 1);
    expect(chapterQueries()).toBe(1);
  });
});

describe('章节缓存：关闭开关', () => {
  it('CHAPTER_CACHE=off 时始终查库', () => {
    process.env.CHAPTER_CACHE = 'off';

    const first = getChapter(BOOK_ID, 1);
    const second = getChapter(BOOK_ID, 1);

    expect(first).toEqual(second);
    expect(chapterQueries()).toBe(2);
    expect(cache.stats()).toEqual({ size: 0, hits: 0, misses: 0, hitRate: 0 });
  });

  it('关闭期间不写缓存，重新开启后仍从库里读', () => {
    process.env.CHAPTER_CACHE = 'off';
    getChapter(BOOK_ID, 1);
    expect(cache.stats().size).toBe(0);

    delete process.env.CHAPTER_CACHE;
    getChapter(BOOK_ID, 1); // 未命中，查库并回填
    getChapter(BOOK_ID, 1); // 命中
    expect(chapterQueries()).toBe(2);
    expect(cache.stats()).toMatchObject({ size: 1, hits: 1, misses: 1 });
  });

  it('关闭值识别：off/false/0/no 均视为关闭，缺省与 on 视为开启', () => {
    for (const off of ['off', 'OFF', ' false ', '0', 'no']) {
      process.env.CHAPTER_CACHE = off;
      expect(isChapterCacheEnabled()).toBe(false);
    }
    for (const on of ['', 'on', 'true', '1']) {
      process.env.CHAPTER_CACHE = on;
      expect(isChapterCacheEnabled()).toBe(true);
    }
    delete process.env.CHAPTER_CACHE;
    expect(isChapterCacheEnabled()).toBe(true);
  });
});

describe('章节缓存：失效', () => {
  it('delByPrefix(CHAPTER_CACHE_PREFIX) 清掉章节缓存，下次重新查库', () => {
    getChapter(BOOK_ID, 1);
    getChapter(BOOK_ID, 1);
    expect(chapterQueries()).toBe(1);

    cache.delByPrefix(CHAPTER_CACHE_PREFIX);
    expect(cache.stats().size).toBe(0);

    getChapter(BOOK_ID, 1);
    expect(chapterQueries()).toBe(2);
  });

  it('delByPrefix 只清章节前缀，不影响其它键', () => {
    cache.set('book:xiyouji', 'summary');
    getChapter(BOOK_ID, 1);

    cache.delByPrefix(CHAPTER_CACHE_PREFIX);

    expect(cache.get<unknown>(chapterCacheKey(BOOK_ID, 1))).toBeUndefined();
    expect(cache.get<unknown>('book:xiyouji')).toBe('summary');
  });
});

describe('章节缓存：命中率', () => {
  it('1 miss + 2 hit → 0.667', () => {
    getChapter(BOOK_ID, 1);
    getChapter(BOOK_ID, 1);
    getChapter(BOOK_ID, 1);

    const stats = cache.stats();
    expect(stats).toMatchObject({ hits: 2, misses: 1 });
    expect(stats.hitRate).toBe(0.667);
  });

  it('命中率随未命中下降，无读写时为 0', () => {
    expect(cache.stats().hitRate).toBe(0);

    getChapter(BOOK_ID, 1); // miss
    getChapter(BOOK_ID, 1); // hit
    getChapter(BOOK_ID, 2); // miss
    expect(cache.stats()).toMatchObject({ hits: 1, misses: 2 });
    expect(cache.stats().hitRate).toBe(0.333);
  });
});

describe('章节缓存：可观测', () => {
  it('debug 日志带 bookId / chapterIdx / hit', () => {
    process.env.LOG_LEVEL = 'debug';

    getChapter(BOOK_ID, 1);
    getChapter(BOOK_ID, 1);

    const entries = logBuffer.filter((e) => String(e.msg).startsWith('chapter cache'));
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      level: 'debug',
      module: 'reading',
      bookId: BOOK_ID,
      chapterIdx: 1,
      hit: false
    });
    expect(entries[1]).toMatchObject({
      level: 'debug',
      module: 'reading',
      bookId: BOOK_ID,
      chapterIdx: 1,
      hit: true
    });
  });

  it('关闭缓存时也记一条 hit=false 的 debug 日志', () => {
    process.env.LOG_LEVEL = 'debug';
    process.env.CHAPTER_CACHE = 'off';

    getChapter(BOOK_ID, 1);

    const entries = logBuffer.filter((e) => String(e.msg).startsWith('chapter cache'));
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ msg: 'chapter cache disabled', hit: false });
  });

  it('GET /api/v1/health?deep=1 返回 cache 字段', async () => {
    getChapter(BOOK_ID, 1); // miss
    getChapter(BOOK_ID, 1); // hit

    const res = await healthGET(new Request('http://localhost/api/v1/health?deep=1'));
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.data.checks.db.ok).toBe(true);
    expect(body.data.cache).toEqual({ size: 1, hits: 1, misses: 1, hitRate: 0.5 });
  });
});
