import { ok, fail, fromZod, guard, rateLimit } from '@/lib/http';
import { progressInputSchema } from '@/lib/validation';
import { exec, query } from '@/lib/db';
import { readerFromRequest } from '@/modules/users/identity';
import { emit } from '@/lib/events/bus';
import { evaluate, collectStats } from '@/modules/achievements/registry';
import { rewardChapterRead } from '@/modules/points/ledger';
import { trackEvent } from '@/lib/analytics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  return guard(async () => {
    const readerId = readerFromRequest(req);
    if (!readerId) return fail('缺少或非法的读者标识', 401, 'no_reader');
    // 关联书籍与章节，前端可直接展示「书名 · 第 N 回」，无需二次请求
    const rows = query<{
      book_id: string;
      book_title: string | null;
      author: string | null;
      chapter_idx: number;
      chapter_title: string | null;
      total_chapters: number | null;
      percent: number;
      updated_at: string;
    }>(
      `SELECT p.book_id,
              b.title   AS book_title,
              b.author  AS author,
              p.chapter_idx,
              c.title   AS chapter_title,
              b.chapter_count AS total_chapters,
              p.percent,
              p.updated_at
         FROM reading_progress p
         LEFT JOIN books b ON b.id = p.book_id
         LEFT JOIN chapters c ON c.book_id = p.book_id AND c.idx = p.chapter_idx
        WHERE p.reader_id = ?
        ORDER BY p.updated_at DESC`,
      [readerId]
    );

    return ok(
      rows.map((r) => ({
        bookId: r.book_id,
        bookTitle: r.book_title,
        author: r.author,
        chapterIdx: r.chapter_idx,
        chapterTitle: r.chapter_title,
        totalChapters: r.total_chapters,
        percent: r.percent,
        updatedAt: r.updated_at
      }))
    );
  });
}

export async function POST(req: Request) {
  return guard(async () => {
    const limited = rateLimit(req, 'write', 'progress');
    if (limited) return limited;

    const readerId = readerFromRequest(req);
    if (!readerId) return fail('缺少或非法的读者标识', 401, 'no_reader');

    const parsed = progressInputSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fromZod(parsed.error);

    const { bookId, chapterIdx, percent } = parsed.data;
    const now = new Date().toISOString();

    exec(
      `INSERT INTO reading_progress(reader_id, book_id, chapter_idx, percent, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(reader_id, book_id) DO UPDATE SET
         chapter_idx = excluded.chapter_idx,
         percent = excluded.percent,
         updated_at = excluded.updated_at`,
      [readerId, bookId, chapterIdx, percent, now]
    );

    emit({ type: 'reading.progress', bookId, chapterIdx, percent, readerId });
    trackEvent('chapter.open', { bookId, chapterIdx });

    let earned = false;
    if (percent >= 0.9) {
      earned = rewardChapterRead(readerId, bookId, chapterIdx);
      emit({ type: 'chapter.read', bookId, chapterIdx, readerId });
      trackEvent('chapter.finish', { bookId, chapterIdx });
    }

    const unlocked = evaluate(readerId, collectStats(readerId));
    return ok({
      saved: true,
      earnedPoints: earned,
      unlocked: unlocked.map((a) => ({ id: a.id, title: a.title, icon: a.icon }))
    });
  }, { route: 'progress' });
}
