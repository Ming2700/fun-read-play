/**
 * 用户偏好仓储
 *
 * 允许的键白名单，避免把任意 key 写进库（防滥用 + 便于将来迁移）。
 */
import { exec, query } from '@/lib/db';

export const ALLOWED_KEYS = [
  'theme',        // light | sepia | dark
  'fontSize',     // 14-26
  'gameDifficulty',
  'showHistoryPublic'
] as const;

export type PreferenceKey = (typeof ALLOWED_KEYS)[number];

export type Preferences = Partial<Record<PreferenceKey, string>>;

export function listPreferences(readerId: string): Preferences {
  const rows = query<{ key: string; value: string }>(
    'SELECT key, value FROM preferences WHERE reader_id = ?',
    [readerId]
  );
  const out: Preferences = {};
  for (const r of rows) {
    if ((ALLOWED_KEYS as readonly string[]).includes(r.key)) {
      out[r.key as PreferenceKey] = r.value;
    }
  }
  return out;
}

export function setPreference(readerId: string, key: PreferenceKey, value: string): void {
  if (!(ALLOWED_KEYS as readonly string[]).includes(key)) {
    throw new Error(`不支持的偏好项：${key}`);
  }
  exec(
    `INSERT INTO preferences(reader_id, key, value, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(reader_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [readerId, key, value, new Date().toISOString()]
  );
}

export function setPreferences(readerId: string, patch: Preferences): number {
  let n = 0;
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    if (!(ALLOWED_KEYS as readonly string[]).includes(k)) continue;
    setPreference(readerId, k as PreferenceKey, String(v));
    n += 1;
  }
  return n;
}
