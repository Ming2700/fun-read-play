import { ok, fail, guard } from '@/lib/http';
import { z } from 'zod';
import { requirePermission } from '@/modules/auth/service';
import { exec, query, queryOne } from '@/lib/db';
import { record as audit } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const createSchema = z.object({
  id: z.string().min(1).max(64).regex(/^[a-z0-9_-]+$/i),
  title: z.string().min(1).max(120),
  author: z.string().min(1).max(60),
  dynasty: z.string().max(30).optional(),
  description: z.string().max(1000).optional(),
  source: z.object({
    type: z.enum(['public_domain', 'licensed', 'open_license', 'preview']),
    origin: z.string().max(300),
    note: z.string().max(500),
    license: z.string().max(60),
    licenseNote: z.string().max(500)
  })
});

/** 书籍列表（含章节数与来源摘要） */
export async function GET(req: Request) {
  return guard(async () => {
    requirePermission(req.headers.get('x-session-token'), 'content:write');
    const rows = query<{
      id: string;
      title: string;
      author: string;
      dynasty: string | null;
      chapter_count: number;
      char_count: number;
      source_json: string;
    }>('SELECT id, title, author, dynasty, chapter_count, char_count, source_json FROM books ORDER BY title');

    return ok(
      rows.map((r) => {
        let source: Record<string, unknown> = {};
        try {
          source = JSON.parse(r.source_json);
        } catch {
          /* 忽略损坏的来源 */
        }
        return {
          id: r.id,
          title: r.title,
          author: r.author,
          dynasty: r.dynasty,
          chapterCount: r.chapter_count,
          charCount: r.char_count,
          license: source.license ?? null,
          origin: source.origin ?? null
        };
      })
    );
  }, { route: 'admin.books.list' });
}

/** 新建书籍（元数据；正文通过导入脚本或后续章节接口写入） */
export async function POST(req: Request) {
  return guard(async () => {
    const user = requirePermission(req.headers.get('x-session-token'), 'content:write');
    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fail('validation_error', undefined, undefined, parsed.error.flatten());

    const { id, title, author, dynasty, description, source } = parsed.data;
    const exists = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM books WHERE id = ?', [id]);
    if (exists && exists.n > 0) return fail('conflict');

    const sourceJson = JSON.stringify({
      ...source,
      retrievedAt: new Date().toISOString().slice(0, 10),
      chapterCount: 0,
      charCount: 0,
      checksumSha256: ''
    });

    exec(
      `INSERT INTO books(id, title, author, dynasty, description, source_json, chapter_count, char_count)
       VALUES (?, ?, ?, ?, ?, ?, 0, 0)`,
      [id, title, author, dynasty ?? null, description ?? null, sourceJson]
    );

    audit({
      action: 'content.import',
      actor: `user:${user.id}`,
      targetType: 'book',
      targetId: id,
      detail: { event: 'create_book', title }
    });

    return ok({ id });
  }, { route: 'admin.books.create' });
}
