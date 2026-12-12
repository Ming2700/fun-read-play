import { query, queryOne } from '@/lib/db';
import { cache } from '@/lib/cache';
import { logger } from '@/lib/logger';
import type { BookSource, BookSummary, ChapterSummary, Chapter } from './types';

/**
 * 阅读仓储
 *
 * 章节正文是读多写少的冷数据（单章 3k+ 字，前端翻页频率高），
 * 所以 getChapter 走缓存层：
 * - key：`chapter:{bookId}:{idx}`
 * - TTL：`CHAPTER_CACHE_TTL_MS`，默认 300000（5 分钟）
 * - 开关：`CHAPTER_CACHE=off` 时直连数据库，用于排查「是不是缓存的问题」
 * - 失效：内容导入（scripts/seed.ts）后 `cache.delByPrefix('chapter:')`
 *
 * 边界说明（详见 docs/MODULES.md）：
 * 1. 只缓存存在的章节，不缓存 null —— 内容补录后不会残留「查不到」的假结果；
 *    非法序号是异常路径，直查数据库代价可接受。
 * 2. 内存缓存是进程内的：多进程/多实例下互不共享，导入后清缓存只对当前进程生效，
 *    要跨实例生效必须换成 Redis 等共享实现（接口不变）。
 */
const log = logger.child({ module: 'reading' });

/** 章节缓存键前缀；seed 失效时也用它，改动需同步 scripts/seed.ts */
export const CHAPTER_CACHE_PREFIX = 'chapter:';

/** 默认 5 分钟 */
export const DEFAULT_CHAPTER_CACHE_TTL_MS = 300_000;

/** 关闭值：off/false/0/no（大小写不敏感）；缺省即开启 */
const OFF_VALUES = ['off', 'false', '0', 'no'];

/** 缓存是否启用：每次调用都读 env，便于测试与在线排障 */
export function isChapterCacheEnabled(): boolean {
  const raw = (process.env.CHAPTER_CACHE ?? '').trim().toLowerCase();
  return OFF_VALUES.includes(raw) === false;
}

/** TTL：非法/非正值回退默认值，避免被一个笔误配成「几乎不缓存」或「永不过期」 */
export function chapterCacheTtlMs(): number {
  const raw = Number(process.env.CHAPTER_CACHE_TTL_MS);
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_CHAPTER_CACHE_TTL_MS;
}

export function chapterCacheKey(bookId: string, index: number): string {
  return `${CHAPTER_CACHE_PREFIX}${bookId}:${index}`;
}

interface BookRow {
  id: string;
  title: string;
  author: string;
  dynasty: string;
  description: string;
  source_json: string;
  chapter_count: number;
  char_count: number;
}

function toSummary(row: BookRow): BookSummary {
  return {
    id: row.id,
    title: row.title,
    author: row.author,
    dynasty: row.dynasty,
    description: row.description,
    chapterCount: row.chapter_count,
    charCount: row.char_count,
    source: JSON.parse(row.source_json) as BookSource
  };
}

export function listBooks(): BookSummary[] {
  return query<BookRow>('SELECT * FROM books ORDER BY title').map(toSummary);
}

export function getBook(bookId: string): BookSummary | null {
  const row = queryOne<BookRow>('SELECT * FROM books WHERE id = ?', [bookId]);
  return row ? toSummary(row) : null;
}

export function listChapters(bookId: string): ChapterSummary[] {
  return query<{ idx: number; title: string; char_count: number }>(
    'SELECT idx, title, char_count FROM chapters WHERE book_id = ? ORDER BY idx',
    [bookId]
  ).map((r) => ({ index: r.idx, title: r.title, charCount: r.char_count }));
}

/** 真实查库（缓存未命中/关闭时走这里） */
function selectChapter(bookId: string, index: number): Chapter | null {
  const row = queryOne<{ idx: number; title: string; content: string }>(
    'SELECT idx, title, content FROM chapters WHERE book_id = ? AND idx = ?',
    [bookId, index]
  );
  return row ? { index: row.idx, title: row.title, content: row.content } : null;
}

/**
 * 取一章正文。签名保持不变（向后兼容），缓存对调用方透明。
 */
export function getChapter(bookId: string, index: number): Chapter | null {
  const key = chapterCacheKey(bookId, index);

  // 关闭时完全不碰缓存：不读、不写、不计数，行为与未接入缓存一致
  if (!isChapterCacheEnabled()) {
    const chapter = selectChapter(bookId, index);
    log.debug('chapter cache disabled', { bookId, chapterIdx: index, hit: false });
    return chapter;
  }

  const cached = cache.get<Chapter>(key);
  if (cached !== undefined) {
    log.debug('chapter cache hit', { bookId, chapterIdx: index, hit: true });
    return cached;
  }

  const chapter = selectChapter(bookId, index);
  if (chapter !== null) cache.set(key, chapter, chapterCacheTtlMs());
  log.debug('chapter cache miss', { bookId, chapterIdx: index, hit: false });
  return chapter;
}

/** 完整性报告：给 /api/v1/books/:id/verify 与内容校验脚本共用 */
export function verifyBook(bookId: string) {
  const book = getBook(bookId);
  if (!book) return null;
  const rows = query<{ idx: number }>('SELECT idx FROM chapters WHERE book_id = ? ORDER BY idx', [
    bookId
  ]);
  const indexes = rows.map((r) => r.idx);
  const missing: number[] = [];
  for (let i = 1; i <= book.chapterCount; i++) {
    if (!indexes.includes(i)) missing.push(i);
  }
  const chars = queryOne<{ n: number }>(
    'SELECT COALESCE(SUM(char_count),0) AS n FROM chapters WHERE book_id = ?',
    [bookId]
  );
  return {
    bookId,
    declaredChapters: book.chapterCount,
    actualChapters: indexes.length,
    missingChapters: missing,
    declaredChars: book.charCount,
    actualChars: chars?.n ?? 0,
    consistent: missing.length === 0 && indexes.length === book.chapterCount
  };
}
