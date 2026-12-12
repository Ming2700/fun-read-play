/**
 * 公告仓储
 */
import { exec, query, queryOne } from '@/lib/db';

export interface Announcement {
  id: number;
  title: string;
  body: string;
  pinned: boolean;
  status: string;
  publishedAt: string | null;
  createdAt: string;
}

interface Row {
  id: number;
  title: string;
  body: string;
  pinned: number;
  status: string;
  published_at: string | null;
  created_at: string;
}

function toItem(r: Row): Announcement {
  return {
    id: r.id,
    title: r.title,
    body: r.body,
    pinned: !!r.pinned,
    status: r.status,
    publishedAt: r.published_at,
    createdAt: r.created_at
  };
}

/** 前台列表：只返回已发布，置顶优先，其余按发布时间倒序 */
export function listPublished(limit = 20): Announcement[] {
  return query<Row>(
    `SELECT id, title, body, pinned, status, published_at, created_at
       FROM announcements
      WHERE status = 'published'
      ORDER BY pinned DESC, COALESCE(published_at, created_at) DESC
      LIMIT ?`,
    [limit]
  ).map(toItem);
}

export function getById(id: number): Announcement | null {
  const row = queryOne<Row>(
    'SELECT id, title, body, pinned, status, published_at, created_at FROM announcements WHERE id = ?',
    [id]
  );
  return row ? toItem(row) : null;
}

/** 管理端列表：包含草稿 */
export function listAll(limit = 50): Announcement[] {
  return query<Row>(
    `SELECT id, title, body, pinned, status, published_at, created_at
       FROM announcements ORDER BY pinned DESC, id DESC LIMIT ?`,
    [limit]
  ).map(toItem);
}

export function create(input: {
  title: string;
  body: string;
  pinned?: boolean;
  publish?: boolean;
}): number {
  const now = new Date().toISOString();
  exec(
    `INSERT INTO announcements(title, body, pinned, status, published_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      input.title,
      input.body,
      input.pinned ? 1 : 0,
      input.publish === false ? 'draft' : 'published',
      input.publish === false ? null : now,
      now,
      now
    ]
  );
  const row = queryOne<{ id: number }>('SELECT last_insert_rowid() AS id');
  return row?.id ?? 0;
}

export function update(
  id: number,
  patch: { title?: string; body?: string; pinned?: boolean; status?: string }
): boolean {
  const existing = getById(id);
  if (!existing) return false;
  const now = new Date().toISOString();
  const sets: string[] = ['updated_at = ?'];
  const params: unknown[] = [now];
  if (patch.title !== undefined) {
    sets.push('title = ?');
    params.push(patch.title);
  }
  if (patch.body !== undefined) {
    sets.push('body = ?');
    params.push(patch.body);
  }
  if (patch.pinned !== undefined) {
    sets.push('pinned = ?');
    params.push(patch.pinned ? 1 : 0);
  }
  if (patch.status !== undefined) {
    sets.push('status = ?');
    params.push(patch.status);
    if (patch.status === 'published' && !existing.publishedAt) {
      sets.push('published_at = ?');
      params.push(now);
    }
  }
  params.push(id);
  exec(`UPDATE announcements SET ${sets.join(', ')} WHERE id = ?`, params);
  return true;
}

export function remove(id: number): boolean {
  const before = getById(id);
  exec('DELETE FROM announcements WHERE id = ?', [id]);
  return !!before;
}
