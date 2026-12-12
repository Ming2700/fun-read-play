import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let audit: typeof import('../src/lib/audit');

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-audit-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  vi.resetModules();
  db = await import('../src/lib/db');
  const sql = fs.readFileSync('src/lib/db/migrations/001_init.sql', 'utf8');
  db.execScript(sql);
  const sql2 = fs.readFileSync('src/lib/db/migrations/002_audit_log.sql', 'utf8');
  db.execScript(sql2);
  audit = await import('../src/lib/audit');
});

describe('审计事件', () => {
  it('记录后可按 action 查询', () => {
    expect(
      audit.record({
        action: 'content.import',
        actor: 'system:seed',
        targetType: 'books',
        detail: { books: 2 }
      })
    ).toBe(true);

    const rows = audit.recent(10, 'content.import');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.actor).toBe('system:seed');
    expect(rows[0]!.detail).toEqual({ books: 2 });
    expect(rows[0]!.result).toBe('ok');
  });

  it('失败操作记录 result=failed', () => {
    audit.record({ action: 'admin.login_failed', actor: 'admin:1', result: 'failed' });
    const rows = audit.recent(10, 'admin.login_failed');
    expect(rows[0]!.result).toBe('failed');
  });

  it('requestId 可关联日志', () => {
    audit.record({
      action: 'flag.toggle',
      actor: 'admin:1',
      targetType: 'flag',
      targetId: 'leaderboard',
      requestId: 'req_test_1'
    });
    expect(audit.recent(1)[0]!.requestId).toBe('req_test_1');
  });

  it('按 id 倒序返回，limit 生效', () => {
    for (let i = 0; i < 5; i++) {
      audit.record({ action: 'config.change', actor: 'admin:1', targetId: String(i) });
    }
    const rows = audit.recent(3);
    expect(rows).toHaveLength(3);
    expect(Number(rows[0]!.targetId)).toBeGreaterThan(Number(rows[2]!.targetId));
  });

  it('写入失败不抛异常（表不存在时返回 false）', async () => {
    process.env.DATABASE_FILE = `/tmp/frp-audit-broken-${Date.now()}.db`;
    vi.resetModules();
    const freshDb = await import('../src/lib/db');
    const freshAudit = await import('../src/lib/audit');
    // 不建表，直接写
    expect(freshAudit.record({ action: 'content.import', actor: 'x' })).toBe(false);
    expect(typeof freshDb.query).toBe('function');
  });
});
