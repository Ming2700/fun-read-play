import { ok, fail, notFound, guard } from '@/lib/http';
import { z } from 'zod';
import { requirePermission } from '@/modules/auth/service';
import { exec, queryOne } from '@/lib/db';
import { record as audit } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  author: z.string().min(1).max(60).optional(),
  dynasty: z.string().max(30).optional(),
  description: z.string().max(1000).optional()
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return guard(async () => {
    const user = requirePermission(req.headers.get('x-session-token'), 'content:write');
    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fail('validation_error', undefined, undefined, parsed.error.flatten());

    const existing = queryOne<{ id: string }>('SELECT id FROM books WHERE id = ?', [id]);
    if (!existing) return notFound('书籍不存在');

    const sets: string[] = [];
    const params2: unknown[] = [];
    for (const [k, v] of Object.entries(parsed.data)) {
      if (v === undefined) continue;
      sets.push(`${k} = ?`);
      params2.push(v);
    }
    if (!sets.length) return ok({ changed: 0 });

    params2.push(id);
    exec(`UPDATE books SET ${sets.join(', ')} WHERE id = ?`, params2);

    audit({
      action: 'config.change',
      actor: `user:${user.id}`,
      targetType: 'book',
      targetId: id,
      detail: { event: 'update_book', fields: Object.keys(parsed.data) }
    });

    return ok({ changed: sets.length });
  }, { route: 'admin.books.update' });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return guard(async () => {
    const user = requirePermission(req.headers.get('x-session-token'), 'content:write');
    const existing = queryOne<{ id: string }>('SELECT id FROM books WHERE id = ?', [id]);
    if (!existing) return notFound('书籍不存在');

    // 用实际章节数，而不是 books.chapter_count（后者可能因导入中断而不准）
    const actual = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM chapters WHERE book_id = ?', [id]);
    const chapters = actual?.n ?? 0;

    exec('DELETE FROM chapters WHERE book_id = ?', [id]);
    exec('DELETE FROM books WHERE id = ?', [id]);

    audit({
      action: 'config.change',
      actor: `user:${user.id}`,
      targetType: 'book',
      targetId: id,
      result: 'ok',
      detail: { event: 'delete_book', chapters }
    });

    return ok({ deleted: true, chapters });
  }, { route: 'admin.books.delete' });
}
