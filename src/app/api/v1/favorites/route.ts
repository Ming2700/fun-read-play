import { ok, fail, guard } from '@/lib/http';
import { readerFromRequest } from '@/modules/users/identity';
import { addFavorite, isFavorite, listFavorites, removeFavorite } from '@/modules/library/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  return guard(async () => {
    const readerId = readerFromRequest(req);
    if (!readerId) return fail('no_reader');
    const url = new URL(req.url);
    const bookId = url.searchParams.get('bookId');
    if (bookId) return ok({ favorite: isFavorite(readerId, bookId) });
    return ok(listFavorites(readerId));
  }, { route: 'favorites.list' });
}

export async function POST(req: Request) {
  return guard(async () => {
    const readerId = readerFromRequest(req);
    if (!readerId) return fail('no_reader');
    const body = (await req.json().catch(() => ({}))) as { bookId?: string };
    if (!body.bookId) return fail('validation_error');
    return ok({ added: addFavorite(readerId, body.bookId) });
  }, { route: 'favorites.add' });
}

export async function DELETE(req: Request) {
  return guard(async () => {
    const readerId = readerFromRequest(req);
    if (!readerId) return fail('no_reader');
    const bookId = new URL(req.url).searchParams.get('bookId');
    if (!bookId) return fail('validation_error');
    return ok({ removed: removeFavorite(readerId, bookId) });
  }, { route: 'favorites.remove' });
}
