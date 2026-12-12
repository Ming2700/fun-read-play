import { query, queryOne } from '@/lib/db';
import type { BookSource, BookSummary, ChapterSummary, Chapter } from './types';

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

export function getChapter(bookId: string, index: number): Chapter | null {
  const row = queryOne<{ idx: number; title: string; content: string }>(
    'SELECT idx, title, content FROM chapters WHERE book_id = ? AND idx = ?',
    [bookId, index]
  );
  return row ? { index: row.idx, title: row.title, content: row.content } : null;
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
