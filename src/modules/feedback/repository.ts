/**
 * 反馈仓储
 */
import { exec, query, queryOne } from '@/lib/db';

export interface FeedbackItem {
  id: number;
  readerId: string;
  kind: string;
  title: string;
  body: string;
  contact: string | null;
  status: string;
  reply: string | null;
  createdAt: string;
}

interface Row {
  id: number;
  reader_id: string;
  kind: string;
  title: string;
  body: string;
  contact: string | null;
  status: string;
  reply: string | null;
  created_at: string;
}

function toItem(r: Row): FeedbackItem {
  return {
    id: r.id,
    readerId: r.reader_id,
    kind: r.kind,
    title: r.title,
    body: r.body,
    contact: r.contact,
    status: r.status,
    reply: r.reply,
    createdAt: r.created_at
  };
}

export function create(input: {
  readerId: string;
  kind?: string;
  title: string;
  body: string;
  contact?: string;
}): number {
  const now = new Date().toISOString();
  exec(
    `INSERT INTO feedback(reader_id, kind, title, body, contact, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'open', ?, ?)`,
    [input.readerId, input.kind ?? 'other', input.title, input.body, input.contact ?? null, now, now]
  );
  const row = queryOne<{ id: number }>('SELECT last_insert_rowid() AS id');
  return row?.id ?? 0;
}

export function listMine(readerId: string, limit = 50): FeedbackItem[] {
  return query<Row>(
    `SELECT id, reader_id, kind, title, body, contact, status, reply, created_at
       FROM feedback WHERE reader_id = ? ORDER BY id DESC LIMIT ?`,
    [readerId, limit]
  ).map(toItem);
}

export function listAll(limit = 100, status?: string): FeedbackItem[] {
  const rows = status
    ? query<Row>(
        `SELECT id, reader_id, kind, title, body, contact, status, reply, created_at
           FROM feedback WHERE status = ? ORDER BY id DESC LIMIT ?`,
        [status, limit]
      )
    : query<Row>(
        `SELECT id, reader_id, kind, title, body, contact, status, reply, created_at
           FROM feedback ORDER BY id DESC LIMIT ?`,
        [limit]
      );
  return rows.map(toItem);
}

export function updateStatus(
  id: number,
  patch: { status?: string; reply?: string }
): boolean {
  const existing = queryOne<{ id: number }>('SELECT id FROM feedback WHERE id = ?', [id]);
  if (!existing) return false;

  const sets: string[] = ['updated_at = ?'];
  const params: unknown[] = [new Date().toISOString()];
  if (patch.status !== undefined) {
    sets.push('status = ?');
    params.push(patch.status);
  }
  if (patch.reply !== undefined) {
    sets.push('reply = ?');
    params.push(patch.reply);
  }
  params.push(id);
  exec(`UPDATE feedback SET ${sets.join(', ')} WHERE id = ?`, params);
  return true;
}

export function countByStatus(): Record<string, number> {
  const rows = query<{ status: string; n: number }>(
    'SELECT status, COUNT(*) AS n FROM feedback GROUP BY status'
  );
  const out: Record<string, number> = {};
  for (const r of rows) out[r.status] = r.n;
  return out;
}
