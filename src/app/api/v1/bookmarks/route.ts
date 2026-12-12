import { ok, fail, guard } from '@/lib/http';
import { z } from 'zod';
import { readerFromRequest } from '@/modules/users/identity';
import { addBookmark, listBookmarks, removeBookmark } from '@/modules/library/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const addSchema = z.object({
  bookId: z.string().min(1).max(64),
  chapterIdx: z.coerce.number().int().min(1).max(1000),
  note: z.string().max(200).optional()
});

export async function GET(req: Request) {
  return guard(async () => {
    const readerId = readerFromRequest(req);
    if (!readerId) return fail('no_reader');
    const bookId = new URL(req.url).searchParams.get('bookId') ?? undefined;
    return ok(listBookmarks(readerId, bookId));
  }, { route: 'bookmarks.list' });
}

export async function POST(req: Request) {
  return guard(async () => {
    const readerId = readerFromRequest(req);
    if (!readerId) return fail('no_reader');
    const parsed = addSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fail('validation_error', undefined, undefined, parsed.error.flatten());
    return ok({ added: addBookmark({ readerId, ...parsed.data }) });
  }, { route: 'bookmarks.add' });
}

export async function DELETE(req: Request) {
  return guard(async () => {
    const readerId = readerFromRequest(req);
    if (!readerId) return fail('no_reader');
    const id = Number(new URL(req.url).searchParams.get('id'));
    if (!Number.isInteger(id) || id <= 0) return fail('validation_error');
    return ok({ removed: removeBookmark(readerId, id) });
  }, { route: 'bookmarks.remove' });
}
