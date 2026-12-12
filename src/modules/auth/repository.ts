/**
 * 账号仓储：用户、会话、绑定、登录尝试
 *
 * 只做数据访问，不含业务规则（规则在 service.ts）。
 */
import { exec, query, queryOne } from '@/lib/db';

export type Role = 'user' | 'editor' | 'admin';
export type UserStatus = 'active' | 'banned';

export interface UserRecord {
  id: string;
  username: string;
  passwordHash: string;
  displayName: string | null;
  role: Role;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

interface UserRow {
  id: string;
  username: string;
  password_hash: string;
  display_name: string | null;
  role: string;
  status: string;
  created_at: string;
  updated_at: string;
  last_login_at: string | null;
}

function toUser(r: UserRow): UserRecord {
  return {
    id: r.id,
    username: r.username,
    passwordHash: r.password_hash,
    displayName: r.display_name,
    role: (r.role as Role) ?? 'user',
    status: (r.status as UserStatus) ?? 'active',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    lastLoginAt: r.last_login_at
  };
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function findUserByUsername(username: string): UserRecord | null {
  const row = queryOne<UserRow>('SELECT * FROM users WHERE username = ?', [
    normalizeUsername(username)
  ]);
  return row ? toUser(row) : null;
}

export function findUserById(id: string): UserRecord | null {
  const row = queryOne<UserRow>('SELECT * FROM users WHERE id = ?', [id]);
  return row ? toUser(row) : null;
}

export function insertUser(input: {
  id: string;
  username: string;
  passwordHash: string;
  displayName?: string | null;
  role?: Role;
}): void {
  const now = new Date().toISOString();
  exec(
    `INSERT INTO users(id, username, password_hash, display_name, role, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`,
    [
      input.id,
      normalizeUsername(input.username),
      input.passwordHash,
      input.displayName ?? null,
      input.role ?? 'user',
      now,
      now
    ]
  );
}

export function touchLogin(userId: string): void {
  const now = new Date().toISOString();
  exec('UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?', [now, now, userId]);
}

export function setUserStatus(userId: string, status: UserStatus): void {
  exec('UPDATE users SET status = ?, updated_at = ? WHERE id = ?', [
    status,
    new Date().toISOString(),
    userId
  ]);
}

export function setUserRole(userId: string, role: Role): void {
  exec('UPDATE users SET role = ?, updated_at = ? WHERE id = ?', [
    role,
    new Date().toISOString(),
    userId
  ]);
}

export function updatePasswordHash(userId: string, passwordHash: string): void {
  exec('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [
    passwordHash,
    new Date().toISOString(),
    userId
  ]);
}

// ---------- 会话 ----------

export interface SessionRecord {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export function insertSession(input: {
  token: string;
  userId: string;
  expiresAt: string;
  userAgent?: string | null;
  ip?: string | null;
}): void {
  exec(
    'INSERT INTO sessions(token, user_id, created_at, expires_at, user_agent, ip) VALUES (?, ?, ?, ?, ?, ?)',
    [
      input.token,
      input.userId,
      new Date().toISOString(),
      input.expiresAt,
      input.userAgent ?? null,
      input.ip ?? null
    ]
  );
}

export function findSession(token: string): SessionRecord | null {
  const row = queryOne<{
    token: string;
    user_id: string;
    created_at: string;
    expires_at: string;
  }>('SELECT token, user_id, created_at, expires_at FROM sessions WHERE token = ?', [token]);
  if (!row) return null;
  return {
    token: row.token,
    userId: row.user_id,
    createdAt: row.created_at,
    expiresAt: row.expires_at
  };
}

export function deleteSession(token: string): void {
  exec('DELETE FROM sessions WHERE token = ?', [token]);
}

export function deleteUserSessions(userId: string, exceptToken?: string): void {
  if (exceptToken) {
    exec('DELETE FROM sessions WHERE user_id = ? AND token <> ?', [userId, exceptToken]);
  } else {
    exec('DELETE FROM sessions WHERE user_id = ?', [userId]);
  }
}

export function purgeExpiredSessions(now = new Date().toISOString()): number {
  const before = query<{ n: number }>('SELECT COUNT(*) AS n FROM sessions WHERE expires_at <= ?', [
    now
  ]);
  exec('DELETE FROM sessions WHERE expires_at <= ?', [now]);
  return before[0]?.n ?? 0;
}

// ---------- 匿名绑定 ----------

export function bindReader(readerId: string, userId: string): boolean {
  const existing = queryOne<{ user_id: string }>('SELECT user_id FROM reader_bind WHERE reader_id = ?', [
    readerId
  ]);
  if (existing) return existing.user_id === userId;
  exec('INSERT INTO reader_bind(reader_id, user_id, bound_at) VALUES (?, ?, ?)', [
    readerId,
    userId,
    new Date().toISOString()
  ]);
  return true;
}

export function readersOfUser(userId: string): string[] {
  return query<{ reader_id: string }>('SELECT reader_id FROM reader_bind WHERE user_id = ?', [
    userId
  ]).map((r) => r.reader_id);
}

export function userIdOfReader(readerId: string): string | null {
  const row = queryOne<{ user_id: string }>('SELECT user_id FROM reader_bind WHERE reader_id = ?', [
    readerId
  ]);
  return row?.user_id ?? null;
}

// ---------- 登录尝试（限流用） ----------

export function recordAttempt(key: string, success: boolean): void {
  exec('INSERT INTO login_attempts(key, success, created_at) VALUES (?, ?, ?)', [
    key,
    success ? 1 : 0,
    new Date().toISOString()
  ]);
}

export function recentFailures(key: string, windowMs: number): number {
  const since = new Date(Date.now() - windowMs).toISOString();
  const row = queryOne<{ n: number }>(
    'SELECT COUNT(*) AS n FROM login_attempts WHERE key = ? AND success = 0 AND created_at >= ?',
    [key, since]
  );
  return row?.n ?? 0;
}

export function clearFailures(key: string): void {
  exec('DELETE FROM login_attempts WHERE key = ? AND success = 0', [key]);
}
