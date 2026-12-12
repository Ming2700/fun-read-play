/**
 * 角色与权限点（RBAC 基础）
 *
 * 设计：
 * - 权限点用 `资源:动作` 命名，稳定不变
 * - 角色到权限点的映射集中在此，新增权限只改这里
 * - 不引入策略引擎，够用即可；将来复杂了再升级到 CASL 之类
 */
export type Role = 'guest' | 'user' | 'editor' | 'admin';

export type Permission =
  | 'content:read'
  | 'content:write'
  | 'content:import'
  | 'user:read:self'
  | 'user:write:self'
  | 'user:manage'
  | 'flag:toggle'
  | 'audit:read'
  | 'stats:read';

const USER_PERMISSIONS: Permission[] = [
  'content:read',
  'user:read:self',
  'user:write:self'
];

const EDITOR_PERMISSIONS: Permission[] = [
  ...USER_PERMISSIONS,
  'content:write',
  'content:import',
  'stats:read'
];

const ADMIN_PERMISSIONS: Permission[] = [
  ...EDITOR_PERMISSIONS,
  'user:manage',
  'flag:toggle',
  'audit:read'
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  guest: ['content:read'],
  user: USER_PERMISSIONS,
  editor: EDITOR_PERMISSIONS,
  admin: ADMIN_PERMISSIONS
};

export function permissionsOf(role: Role): Permission[] {
  return ROLE_PERMISSIONS[role] ?? ROLE_PERMISSIONS.guest;
}

export function hasPermission(role: Role, permission: Permission): boolean {
  return permissionsOf(role).includes(permission);
}

/** 角色等级，用于「至少需要 editor」这类判断 */
const RANK: Record<Role, number> = { guest: 0, user: 1, editor: 2, admin: 3 };

export function atLeast(role: Role, minimum: Role): boolean {
  return (RANK[role] ?? 0) >= (RANK[minimum] ?? 0);
}
