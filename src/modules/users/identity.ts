/**
 * 匿名用户身份
 *
 * MVP 不收集任何个人信息：前端生成随机 ID 存 localStorage，随请求头 X-Reader-Id 带上。
 * 未来接登录：把 anonymousId 与 userId 绑定即可，进度/积分数据无需迁移。
 */
import { exec, queryOne } from '@/lib/db';

export const READER_HEADER = 'x-reader-id';

const ID_PATTERN = /^[a-z0-9-]{8,64}$/i;

export function isValidReaderId(id: string | null | undefined): id is string {
  return !!id && ID_PATTERN.test(id);
}

/** 确保读者记录存在（懒创建），返回 ID 或 null */
export function ensureReader(rawId: string | null | undefined): string | null {
  if (!isValidReaderId(rawId)) return null;
  const now = new Date().toISOString();
  const existing = queryOne<{ id: string }>('SELECT id FROM readers WHERE id = ?', [rawId]);
  if (existing) {
    exec('UPDATE readers SET last_seen_at = ? WHERE id = ?', [now, rawId]);
    return rawId;
  }
  exec('INSERT INTO readers(id, created_at, last_seen_at) VALUES (?, ?, ?)', [rawId, now, now]);
  return rawId;
}

export function readerFromRequest(req: Request): string | null {
  return ensureReader(req.headers.get(READER_HEADER));
}
