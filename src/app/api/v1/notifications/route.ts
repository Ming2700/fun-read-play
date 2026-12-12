import { ok, fail, guard } from '@/lib/http';
import { readerFromRequest } from '@/modules/users/identity';
import {
  listNotifications,
  markRead,
  removeNotification,
  unreadCount
} from '@/modules/notifications/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  return guard(async () => {
    const readerId = readerFromRequest(req);
    if (!readerId) return fail('no_reader');
    const url = new URL(req.url);
    if (url.searchParams.get('unread') === '1') {
      return ok({ unread: unreadCount(readerId) });
    }
    return ok({ items: listNotifications(readerId), unread: unreadCount(readerId) });
  }, { route: 'notifications.list' });
}

/** 标记已读：带 id 标记单条，不带则全部已读 */
export async function POST(req: Request) {
  return guard(async () => {
    const readerId = readerFromRequest(req);
    if (!readerId) return fail('no_reader');
    const body = (await req.json().catch(() => ({}))) as { id?: number };
    const changed = markRead(readerId, typeof body.id === 'number' ? body.id : undefined);
    return ok({ changed, unread: unreadCount(readerId) });
  }, { route: 'notifications.read' });
}

export async function DELETE(req: Request) {
  return guard(async () => {
    const readerId = readerFromRequest(req);
    if (!readerId) return fail('no_reader');
    const id = Number(new URL(req.url).searchParams.get('id'));
    if (!Number.isInteger(id) || id <= 0) return fail('validation_error');
    return ok({ removed: removeNotification(readerId, id) });
  }, { route: 'notifications.remove' });
}
