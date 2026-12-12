/**
 * 账号服务：注册 / 登录 / 退出 / 会话校验 / 匿名绑定
 *
 * 业务规则集中在此，仓储只负责存取。
 */
import { randomBytes } from 'node:crypto';
import { AppError } from '@/lib/errors';
import { logger } from '@/lib/logger';
import { record as audit } from '@/lib/audit';
import { checkPasswordStrength, hashPassword, verifyPassword } from '@/lib/auth/password';
import { hasPermission, type Permission, type Role } from '@/lib/auth/roles';
import {
  bindReader,
  clearFailures,
  deleteSession,
  deleteUserSessions,
  findSession,
  findUserById,
  findUserByUsername,
  insertSession,
  insertUser,
  normalizeUsername,
  recentFailures,
  recordAttempt,
  touchLogin,
  updatePasswordHash,
  type UserRecord
} from './repository';

const SESSION_DAYS = Number(process.env.SESSION_DAYS || 30);
/** 限流窗口与阈值：同一 key 10 分钟内失败 5 次即锁定 */
const LOCK_WINDOW_MS = Number(process.env.LOGIN_LOCK_WINDOW_MS || 10 * 60 * 1000);
const LOCK_THRESHOLD = Number(process.env.LOGIN_LOCK_THRESHOLD || 5);

function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${randomBytes(4).toString('hex')}`;
}

function newToken(): string {
  return randomBytes(32).toString('hex');
}

function expiresAt(): string {
  return new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

export interface PublicUser {
  id: string;
  username: string;
  displayName: string | null;
  role: Role;
  status: string;
  createdAt: string;
  lastLoginAt: string | null;
}

function toPublic(u: UserRecord): PublicUser {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    role: u.role,
    status: u.status,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt
  };
}

/** 用户名规则：3–32 位，字母数字下划线点，或以 @ 的邮箱形态 */
const USERNAME_RE = /^[a-z0-9_.@-]{3,64}$/;

export function register(input: {
  username: string;
  password: string;
  displayName?: string;
  ip?: string;
  userAgent?: string;
}): { user: PublicUser; token: string } {
  const username = normalizeUsername(input.username);
  if (!USERNAME_RE.test(username)) {
    throw new AppError('validation_error', '用户名 3–64 位，可用字母数字与 _ . @ -');
  }
  const pwdError = checkPasswordStrength(input.password);
  if (pwdError) throw new AppError('validation_error', pwdError);

  if (findUserByUsername(username)) {
    throw new AppError('conflict', '这个用户名已被注册');
  }

  const id = newId('u');
  insertUser({
    id,
    username,
    passwordHash: hashPassword(input.password),
    displayName: input.displayName?.trim() || null
  });

  const token = newToken();
  insertSession({
    token,
    userId: id,
    expiresAt: expiresAt(),
    ip: input.ip ?? null,
    userAgent: input.userAgent ?? null
  });
  touchLogin(id);

  const user = findUserById(id)!;
  audit({
    action: 'admin.login',
    actor: `user:${id}`,
    targetType: 'user',
    targetId: id,
    detail: { event: 'register' }
  });

  return { user: toPublic(user), token };
}

export function login(input: {
  username: string;
  password: string;
  ip?: string;
  userAgent?: string;
}): { user: PublicUser; token: string } {
  const username = normalizeUsername(input.username);
  const userKey = `user:${username}`;
  const ipKey = input.ip ? `ip:${input.ip}` : null;

  // 限流：用户名维度 + IP 维度任一超阈值即拒绝
  for (const key of [userKey, ipKey].filter(Boolean) as string[]) {
    if (recentFailures(key, LOCK_WINDOW_MS) >= LOCK_THRESHOLD) {
      audit({
        action: 'admin.login_failed',
        actor: `login:${username}`,
        result: 'failed',
        detail: { reason: 'locked', key }
      });
      throw new AppError('rate_limited', '尝试次数过多，请稍后再试');
    }
  }

  const user = findUserByUsername(username);
  const ok = user ? verifyPassword(input.password, user.passwordHash) : false;

  if (!user || !ok) {
    recordAttempt(userKey, false);
    if (ipKey) recordAttempt(ipKey, false);
    audit({
      action: 'admin.login_failed',
      actor: `login:${username}`,
      result: 'failed',
      detail: { reason: user ? 'bad_password' : 'no_user' }
    });
    throw new AppError('no_reader', '用户名或密码不对');
  }

  if (user.status !== 'active') {
    audit({
      action: 'admin.login_failed',
      actor: `user:${user.id}`,
      result: 'failed',
      detail: { reason: 'banned' }
    });
    throw new AppError('forbidden', '账号已被封禁');
  }

  clearFailures(userKey);
  if (ipKey) clearFailures(ipKey);

  const token = newToken();
  insertSession({
    token,
    userId: user.id,
    expiresAt: expiresAt(),
    ip: input.ip ?? null,
    userAgent: input.userAgent ?? null
  });
  touchLogin(user.id);

  logger.child({ module: 'auth' }).info('login ok', { userId: user.id });

  return { user: toPublic(findUserById(user.id)!), token };
}

export function logout(token: string): void {
  deleteSession(token);
}

/** 校验会话，返回用户或 null（过期自动清理） */
export function sessionUser(token: string | null | undefined): UserRecord | null {
  if (!token) return null;
  const session = findSession(token);
  if (!session) return null;

  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    deleteSession(token);
    return null;
  }
  const user = findUserById(session.userId);
  if (!user || user.status !== 'active') return null;
  return user;
}

export function publicOf(user: UserRecord): PublicUser {
  return toPublic(user);
}

/** 把匿名 reader 绑定到账号，历史进度无需迁移 */
export function bindAnonymous(readerId: string, userId: string): boolean {
  const ok = bindReader(readerId, userId);
  if (ok) {
    audit({
      action: 'config.change',
      actor: `user:${userId}`,
      targetType: 'reader',
      targetId: readerId,
      detail: { event: 'bind_reader' }
    });
  }
  return ok;
}

/** 改密码：校验旧密码，成功后踢掉其它设备 */
export function changePassword(input: {
  userId: string;
  oldPassword: string;
  newPassword: string;
  keepToken?: string;
}): void {
  const user = findUserById(input.userId);
  if (!user) throw new AppError('not_found', '账号不存在');
  if (!verifyPassword(input.oldPassword, user.passwordHash)) {
    throw new AppError('validation_error', '当前密码不对');
  }
  const pwdError = checkPasswordStrength(input.newPassword);
  if (pwdError) throw new AppError('validation_error', pwdError);

  updatePasswordHash(input.userId, hashPassword(input.newPassword));
  deleteUserSessions(input.userId, input.keepToken);
}

/**
 * 权限校验：无会话或权限不足时抛 AppError，由 guard 统一转成 403
 * 用法：const user = requirePermission(token, 'audit:read')
 */
export function requirePermission(
  token: string | null | undefined,
  permission: Permission
): UserRecord {
  const user = sessionUser(token);
  if (!user) throw new AppError('no_reader', '请先登录');
  if (!hasPermission(user.role, permission)) {
    throw new AppError('forbidden', `缺少权限：${permission}`);
  }
  return user;
}

export const AUTH_LIMITS = { LOCK_WINDOW_MS, LOCK_THRESHOLD, SESSION_DAYS };
