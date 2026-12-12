/**
 * 全局搜索
 *
 * MVP 用 LIKE（数据量小，130 万字中文 LIKE 可接受）；
 * 未来正文搜索换 FTS5，接口签名不变（见 docs/EXTENSIBILITY.md#12-搜索预留）。
 */
import { query } from '@/lib/db';

export interface SearchHit {
  type: 'book' | 'chapter' | 'announcement';
  id: string;
  title: string;
  subtitle: string | null;
  link: string;
}

/** 防止用户输入 % _ 被当成通配符 */
function escapeLike(raw: string): string {
  return raw.replace(/[\\%_]/g, (c) => '\\' + c);
}

export function searchAll(rawQuery: string, limit = 20): SearchHit[] {
  const q = rawQuery.trim();
  if (!q) return [];
  const pattern = `%${escapeLike(q)}%`;
  const hits: SearchHit[] = [];

  // 书名 / 作者
  hits.push(
    ...query<{ id: string; title: string; author: string }>(
      `SELECT id, title, author FROM books
        WHERE title LIKE ? ESCAPE '\\' OR author LIKE ? ESCAPE '\\'
        ORDER BY title LIMIT ?`,
      [pattern, pattern, limit]
    ).map((r) => ({
      type: 'book' as const,
      id: r.id,
      title: r.title,
      subtitle: r.author,
      link: `/read/${r.id}`
    }))
  );

  // 章节标题（不搜正文，避免慢查询；正文搜索留待 FTS5）
  hits.push(
    ...query<{ book_id: string; idx: number; title: string; book_title: string }>(
      `SELECT c.book_id, c.idx, c.title, b.title AS book_title
         FROM chapters c JOIN books b ON b.id = c.book_id
        WHERE c.title LIKE ? ESCAPE '\\'
        ORDER BY c.book_id, c.idx LIMIT ?`,
      [pattern, limit]
    ).map((r) => ({
      type: 'chapter' as const,
      id: `${r.book_id}-${r.idx}`,
      title: r.title,
      subtitle: r.book_title,
      link: `/read/${r.book_id}/${r.idx}`
    }))
  );

  // 公告（只搜已发布）
  hits.push(
    ...query<{ id: number; title: string; body: string }>(
      `SELECT id, title, body FROM announcements
        WHERE status = 'published' AND (title LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\')
        ORDER BY pinned DESC, id DESC LIMIT ?`,
      [pattern, pattern, limit]
    ).map((r) => ({
      type: 'announcement' as const,
      id: String(r.id),
      title: r.title,
      subtitle: r.body.slice(0, 40),
      link: `/announcements/${r.id}`
    }))
  );

  return hits.slice(0, limit);
}
