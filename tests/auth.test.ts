import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let svc: typeof import('../src/modules/auth/service');
let repo: typeof import('../src/modules/auth/repository');
let pwd: typeof import('../src/lib/auth/password');
let roles: typeof import('../src/lib/auth/roles');

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-auth-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  vi.resetModules();
  db = await import('../src/lib/db');
  db.execScript(fs.readFileSync('src/lib/db/migrations/001_init.sql', 'utf8'));
  db.execScript(fs.readFileSync('src/lib/db/migrations/002_audit_log.sql', 'utf8'));
  db.execScript(fs.readFileSync('src/lib/db/migrations/003_auth.sql', 'utf8'));
  svc = await import('../src/modules/auth/service');
  repo = await import('../src/modules/auth/repository');
  pwd = await import('../src/lib/auth/password');
  roles = await import('../src/lib/auth/roles');
});

describe('密码哈希', () => {
  it('同一密码两次哈希不同（随机盐）', () => {
    const a = pwd.hashPassword('abc12345');
    const b = pwd.hashPassword('abc12345');
    expect(a).not.toBe(b);
    expect(a.startsWith('scrypt$')).toBe(true);
  });

  it('正确密码校验通过，错误密码失败', () => {
    const h = pwd.hashPassword('abc12345');
    expect(pwd.verifyPassword('abc12345', h)).toBe(true);
    expect(pwd.verifyPassword('abc12346', h)).toBe(false);
  });

  it('损坏的哈希不抛异常，返回 false', () => {
    expect(pwd.verifyPassword('x', 'garbage')).toBe(false);
    expect(pwd.verifyPassword('x', 'scrypt$1$2$3$zz$zz')).toBe(false);
  });

  it('强度校验：短/无字母/无数字都拒绝', () => {
    expect(pwd.checkPasswordStrength('abc1')).toContain('8');
    expect(pwd.checkPasswordStrength('abcdefgh')).toContain('数字');
    expect(pwd.checkPasswordStrength('12345678')).toContain('字母');
    expect(pwd.checkPasswordStrength('abc12345')).toBeNull();
  });
});

describe('注册', () => {
  it('成功注册并返回会话 token', () => {
    const { user, token } = svc.register({ username: 'Alice', password: 'abc12345' });
    expect(user.username).toBe('alice'); // 统一小写
    expect(user.role).toBe('user');
    expect(token).toHaveLength(64);
    expect(svc.sessionUser(token)?.id).toBe(user.id);
  });

  it('重复用户名返回 conflict', () => {
    svc.register({ username: 'bob', password: 'abc12345' });
    expect(() => svc.register({ username: 'BOB', password: 'abc12345' })).toThrow(/已被注册/);
  });

  it('弱密码被拒', () => {
    expect(() => svc.register({ username: 'carol', password: '123' })).toThrow();
  });

  it('非法用户名被拒', () => {
    expect(() => svc.register({ username: 'a', password: 'abc12345' })).toThrow();
    expect(() => svc.register({ username: '有中文', password: 'abc12345' })).toThrow();
  });

  it('密码不落明文（库里只有 scrypt 哈希）', () => {
    svc.register({ username: 'dave', password: 'abc12345' });
    const row = db.queryOne<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE username = ?',
      ['dave']
    );
    expect(row!.password_hash).not.toContain('abc12345');
    expect(row!.password_hash.startsWith('scrypt$')).toBe(true);
  });
});

describe('登录', () => {
  beforeEach(() => {
    svc.register({ username: 'erin', password: 'abc12345' });
  });

  it('正确凭据登录成功', () => {
    const { user, token } = svc.login({ username: 'erin', password: 'abc12345' });
    expect(user.username).toBe('erin');
    expect(svc.sessionUser(token)?.id).toBe(user.id);
  });

  it('密码错误抛错且不返回 token', () => {
    expect(() => svc.login({ username: 'erin', password: 'wrong123' })).toThrow();
  });

  it('不存在的用户同样报错（不泄露用户是否存在）', () => {
    expect(() => svc.login({ username: 'nobody', password: 'abc12345' })).toThrow(/用户名或密码/);
  });

  it('封禁账号无法登录', () => {
    const u = repo.findUserByUsername('erin')!;
    repo.setUserStatus(u.id, 'banned');
    expect(() => svc.login({ username: 'erin', password: 'abc12345' })).toThrow(/封禁/);
  });

  it('连续失败达到阈值后锁定（限流）', () => {
    for (let i = 0; i < 5; i++) {
      expect(() => svc.login({ username: 'erin', password: 'wrong123' })).toThrow();
    }
    // 第 6 次即使密码正确也应被限流
    expect(() => svc.login({ username: 'erin', password: 'abc12345' })).toThrow(/次数过多/);
  });

  it('登录成功会清空失败计数', () => {
    for (let i = 0; i < 3; i++) {
      try {
        svc.login({ username: 'erin', password: 'wrong123' });
      } catch {
        /* 预期失败 */
      }
    }
    expect(repo.recentFailures('user:erin', 60_000)).toBe(3);
    svc.login({ username: 'erin', password: 'abc12345' });
    expect(repo.recentFailures('user:erin', 60_000)).toBe(0);
  });
});

describe('会话', () => {
  it('登出后 token 失效', () => {
    const { token } = svc.register({ username: 'frank', password: 'abc12345' });
    expect(svc.sessionUser(token)).not.toBeNull();
    svc.logout(token);
    expect(svc.sessionUser(token)).toBeNull();
  });

  it('过期会话被清理', () => {
    const { user, token } = svc.register({ username: 'gina', password: 'abc12345' });
    db.exec('UPDATE sessions SET expires_at = ? WHERE token = ?', [
      new Date(Date.now() - 1000).toISOString(),
      token
    ]);
    expect(svc.sessionUser(token)).toBeNull();
    expect(repo.findSession(token)).toBeNull(); // 已被删除
    expect(user.id).toBeTruthy();
  });

  it('改密码后其它设备被踢下线', () => {
    const { user, token } = svc.register({ username: 'hank', password: 'abc12345' });
    const second = svc.login({ username: 'hank', password: 'abc12345' }).token;
    svc.changePassword({
      userId: user.id,
      oldPassword: 'abc12345',
      newPassword: 'xyz98765',
      keepToken: token
    });
    expect(svc.sessionUser(token)).not.toBeNull(); // 当前设备保留
    expect(svc.sessionUser(second)).toBeNull(); // 另一台被踢
    expect(() => svc.login({ username: 'hank', password: 'abc12345' })).toThrow();
    expect(svc.login({ username: 'hank', password: 'xyz98765' }).token).toBeTruthy();
  });
});

describe('匿名绑定', () => {
  it('绑定后可通过 reader 找到账号', () => {
    const { user } = svc.register({ username: 'ivy', password: 'abc12345' });
    expect(svc.bindAnonymous('r-anon-0001', user.id)).toBe(true);
    expect(repo.userIdOfReader('r-anon-0001')).toBe(user.id);
    expect(repo.readersOfUser(user.id)).toContain('r-anon-0001');
  });

  it('重复绑定同一账号幂等，绑到别的账号返回 false', () => {
    const a = svc.register({ username: 'jack', password: 'abc12345' });
    const b = svc.register({ username: 'kate', password: 'abc12345' });
    expect(svc.bindAnonymous('r-anon-0002', a.user.id)).toBe(true);
    expect(svc.bindAnonymous('r-anon-0002', a.user.id)).toBe(true);
    expect(svc.bindAnonymous('r-anon-0002', b.user.id)).toBe(false);
  });
});

describe('RBAC 权限点', () => {
  it('guest 只能读内容', () => {
    expect(roles.hasPermission('guest', 'content:read')).toBe(true);
    expect(roles.hasPermission('guest', 'content:write')).toBe(false);
  });

  it('user 可读写自己的数据，不能管理他人', () => {
    expect(roles.hasPermission('user', 'user:write:self')).toBe(true);
    expect(roles.hasPermission('user', 'user:manage')).toBe(false);
  });

  it('editor 可导入内容，admin 可管用户与审计', () => {
    expect(roles.hasPermission('editor', 'content:import')).toBe(true);
    expect(roles.hasPermission('editor', 'user:manage')).toBe(false);
    expect(roles.hasPermission('admin', 'user:manage')).toBe(true);
    expect(roles.hasPermission('admin', 'audit:read')).toBe(true);
  });

  it('角色等级比较', () => {
    expect(roles.atLeast('admin', 'editor')).toBe(true);
    expect(roles.atLeast('user', 'editor')).toBe(false);
  });
});
