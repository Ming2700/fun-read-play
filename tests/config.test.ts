import { describe, it, expect } from 'vitest';
import { loadConfig, assertConfig, describeConfig, SENSITIVE_KEYS } from '../src/lib/config';

describe('配置校验', () => {
  it('默认值可解析（空环境）', () => {
    const r = loadConfig({} as unknown as NodeJS.ProcessEnv);
    expect(r.ok).toBe(true);
    expect(r.server!.DATABASE_FILE).toBe('./data/app.db');
    expect(r.server!.LOG_LEVEL).toBe('info');
    expect(r.server!.SLOW_REQUEST_MS).toBe(500);
    expect(r.public!.NEXT_PUBLIC_SITE_NAME).toBe('Fun Read Play');
  });

  it('非法 LOG_LEVEL 被拒绝并指出键名', () => {
    const r = loadConfig({ LOG_LEVEL: 'verbose' } as unknown as NodeJS.ProcessEnv);
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.key === 'LOG_LEVEL')).toBe(true);
  });

  it('非法 SLOW_REQUEST_MS（过小）被拒绝', () => {
    const r = loadConfig({ SLOW_REQUEST_MS: '1' } as unknown as NodeJS.ProcessEnv);
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.key === 'SLOW_REQUEST_MS')).toBe(true);
  });

  it('非法 SITE_URL 被拒绝', () => {
    const r = loadConfig({ NEXT_PUBLIC_SITE_URL: 'not-a-url' } as unknown as NodeJS.ProcessEnv);
    expect(r.ok).toBe(false);
  });

  it('assertConfig 在配置非法时抛错，且错误信息不含敏感值', () => {
    const env = {
      NODE_ENV: 'production',
      LOG_LEVEL: 'bad',
      ADMIN_PASSWORD: 'super-secret-value'
    } as unknown as NodeJS.ProcessEnv;
    let msg = '';
    try {
      assertConfig(env);
    } catch (e) {
      msg = (e as Error).message;
    }
    expect(msg).toContain('LOG_LEVEL');
    expect(msg).not.toContain('super-secret-value');
  });

  it('生产环境缺 DATABASE_FILE 时启动失败', () => {
    const env = { NODE_ENV: 'production' } as unknown as NodeJS.ProcessEnv;
    expect(() => assertConfig(env)).toThrow(/DATABASE_FILE/);
  });

  it('生产环境配齐后通过', () => {
    const env = {
      NODE_ENV: 'production',
      DATABASE_FILE: '/var/lib/frp/app.db'
    } as unknown as NodeJS.ProcessEnv;
    expect(assertConfig(env).DATABASE_FILE).toBe('/var/lib/frp/app.db');
  });

  it('describeConfig 只暴露键名与存在性，不含值', () => {
    const d = describeConfig({ ADMIN_PASSWORD: 'secret123' } as unknown as NodeJS.ProcessEnv);
    const json = JSON.stringify(d);
    expect(json).not.toContain('secret123');
    const admin = d.entries.find((e) => e.key === 'ADMIN_PASSWORD');
    expect(admin).toMatchObject({ present: true, sensitive: true });
  });

  it('敏感键清单包含密码与数据库路径', () => {
    expect(SENSITIVE_KEYS).toContain('ADMIN_PASSWORD');
    expect(SENSITIVE_KEYS).toContain('DATABASE_FILE');
  });
});
