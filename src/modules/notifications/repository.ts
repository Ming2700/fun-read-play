/**
 * 站内通知仓储
 */
import { exec, query, queryOne } from '@/lib/db';

export interface NotificationItem {
  id: number;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  createdAt: string;
}

interface Row {
  id: number;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

function toItem(r: Row): NotificationItem {
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    body: r.body,
    link: r.link,
    read: !!r.read_at,
    createdAt: r.created_at
  };
}

export function listNotifications(readerId: string, limit = 50): NotificationItem[] {
  return query<Row>(
    `SELECT id, kind, title, body, link, read_at, created_at
       FROM notifications WHERE reader_id = ? ORDER BY id DESC LIMIT ?`,
    [readerId, limit]
  ).map(toItem);
}

export function unreadCount(readerId: string): number {
  const row = queryOne<{ n: number }>(
    'SELECT COUNT(*) AS n FROM notifications WHERE reader_id = ? AND read_at IS NULL',
    [readerId]
  );
  return row?.n ?? 0;
}

/** 发通知（内部用：成就解锁、公告发布等） */
export function pushNotification(input: {
  readerId: string;
  kind?: string;
  title: string;
  body?: string;
  link?: string;
}): number {
  exec(
    'INSERT INTO notifications(reader_id, kind, title, body, link, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [
      input.readerId,
      input.kind ?? 'system',
      input.title,
      input.body ?? null,
      input.link ?? null,
      new Date().toISOString()
    ]
  );
  const row = queryOne<{ id: number }>('SELECT last_insert_rowid() AS id');
  return row?.id ?? 0;
}

export function markRead(readerId: string, id?: number): number {
  const before = id
    ? queryOne<{ n: number }>(
        'SELECT COUNT(*) AS n FROM notifications WHERE reader_id = ? AND id = ? AND read_at IS NULL',
        [readerId, id]
      )
    : queryOne<{ n: number }>(
        'SELECT COUNT(*) AS n FROM notifications WHERE reader_id = ? AND read_at IS NULL',
        [readerId]
      );
  const now = new Date().toISOString();
  if (id) {
    exec('UPDATE notifications SET read_at = ? WHERE reader_id = ? AND id = ? AND read_at IS NULL', [
      now,
      readerId,
      id
    ]);
  } else {
    exec('UPDATE notifications SET read_at = ? WHERE reader_id = ? AND read_at IS NULL', [
      now,
      readerId
    ]);
  }
  return before?.n ?? 0;
}

export function removeNotification(readerId: string, id: number): boolean {
  const before = queryOne<{ n: number }>(
    'SELECT COUNT(*) AS n FROM notifications WHERE reader_id = ? AND id = ?',
    [readerId, id]
  );
  exec('DELETE FROM notifications WHERE reader_id = ? AND id = ?', [readerId, id]);
  return (before?.n ?? 0) > 0;
}
