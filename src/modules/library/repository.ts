/**
 * 收藏与书签仓储
 *
 * 归属统一用 reader_id：匿名可用，登录后经 reader_bind 归属到账号。
 */
import { exec, query, queryOne } from '@/lib/db';

export interface FavoriteItem {
  bookId: string;
  bookTitle: string | null;
  author: string | null;
  chapterCount: number | null;
  createdAt: string;
}

export interface BookmarkItem {
  id: number;
  bookId: string;
  bookTitle: string | null;
  chapterIdx: number;
  chapterTitle: string | null;
  note: string | null;
  createdAt: string;
}

// ---------- 收藏 ----------

export function listFavorites(readerId: string): FavoriteItem[] {
  return query<{
    book_id: string;
    book_title: string | null;
    author: string | null;
    chapter_count: number | null;
    created_at: string;
  }>(
    `SELECT f.book_id, b.title AS book_title, b.author, b.chapter_count, f.created_at
       FROM favorites f
       LEFT JOIN books b ON b.id = f.book_id
      WHERE f.reader_id = ?
      ORDER BY f.created_at DESC`,
    [readerId]
  ).map((r) => ({
    bookId: r.book_id,
    bookTitle: r.book_title,
    author: r.author,
    chapterCount: r.chapter_count,
    createdAt: r.created_at
  }));
}

export function addFavorite(readerId: string, bookId: string): boolean {
  const exists = queryOne<{ n: number }>(
    'SELECT COUNT(*) AS n FROM favorites WHERE reader_id = ? AND book_id = ?',
    [readerId, bookId]
  );
  if (exists && exists.n > 0) return false;
  exec('INSERT INTO favorites(reader_id, book_id, created_at) VALUES (?, ?, ?)', [
    readerId,
    bookId,
    new Date().toISOString()
  ]);
  return true;
}

export function removeFavorite(readerId: string, bookId: string): boolean {
  const before = queryOne<{ n: number }>(
    'SELECT COUNT(*) AS n FROM favorites WHERE reader_id = ? AND book_id = ?',
    [readerId, bookId]
  );
  exec('DELETE FROM favorites WHERE reader_id = ? AND book_id = ?', [readerId, bookId]);
  return (before?.n ?? 0) > 0;
}

export function isFavorite(readerId: string, bookId: string): boolean {
  const row = queryOne<{ n: number }>(
    'SELECT COUNT(*) AS n FROM favorites WHERE reader_id = ? AND book_id = ?',
    [readerId, bookId]
  );
  return (row?.n ?? 0) > 0;
}

// ---------- 书签 ----------

export function listBookmarks(readerId: string, bookId?: string): BookmarkItem[] {
  const rows = bookId
    ? query<{
        id: number;
        book_id: string;
        book_title: string | null;
        chapter_idx: number;
        chapter_title: string | null;
        note: string | null;
        created_at: string;
      }>(
        `SELECT m.id, m.book_id, b.title AS book_title, m.chapter_idx,
                c.title AS chapter_title, m.note, m.created_at
           FROM bookmarks m
           LEFT JOIN books b ON b.id = m.book_id
           LEFT JOIN chapters c ON c.book_id = m.book_id AND c.idx = m.chapter_idx
          WHERE m.reader_id = ? AND m.book_id = ?
          ORDER BY m.chapter_idx ASC`,
        [readerId, bookId]
      )
    : query<{
        id: number;
        book_id: string;
        book_title: string | null;
        chapter_idx: number;
        chapter_title: string | null;
        note: string | null;
        created_at: string;
      }>(
        `SELECT m.id, m.book_id, b.title AS book_title, m.chapter_idx,
                c.title AS chapter_title, m.note, m.created_at
           FROM bookmarks m
           LEFT JOIN books b ON b.id = m.book_id
           LEFT JOIN chapters c ON c.book_id = m.book_id AND c.idx = m.chapter_idx
          WHERE m.reader_id = ?
          ORDER BY m.created_at DESC`,
        [readerId]
      );

  return rows.map((r) => ({
    id: r.id,
    bookId: r.book_id,
    bookTitle: r.book_title,
    chapterIdx: r.chapter_idx,
    chapterTitle: r.chapter_title,
    note: r.note,
    createdAt: r.created_at
  }));
}

export function addBookmark(input: {
  readerId: string;
  bookId: string;
  chapterIdx: number;
  note?: string;
}): boolean {
  const exists = queryOne<{ n: number }>(
    'SELECT COUNT(*) AS n FROM bookmarks WHERE reader_id = ? AND book_id = ? AND chapter_idx = ?',
    [input.readerId, input.bookId, input.chapterIdx]
  );
  if (exists && exists.n > 0) return false;
  exec(
    'INSERT INTO bookmarks(reader_id, book_id, chapter_idx, note, created_at) VALUES (?, ?, ?, ?, ?)',
    [input.readerId, input.bookId, input.chapterIdx, input.note ?? null, new Date().toISOString()]
  );
  return true;
}

export function removeBookmark(readerId: string, id: number): boolean {
  const before = queryOne<{ n: number }>(
    'SELECT COUNT(*) AS n FROM bookmarks WHERE reader_id = ? AND id = ?',
    [readerId, id]
  );
  exec('DELETE FROM bookmarks WHERE reader_id = ? AND id = ?', [readerId, id]);
  return (before?.n ?? 0) > 0;
}
