import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let audit: typeof import('../src/lib/audit');
let POST: (req: Request) => Promise<Response>;

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-cerr-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  vi.resetModules();
  db = await import('../src/lib/db');
  db.execScript(fs.readFileSync('src/lib/db/migrations/001_init.sql', 'utf8'));
  db.execScript(fs.readFileSync('src/lib/db/migrations/002_audit_log.sql', 'utf8'));
  audit = await import('../src/lib/audit');
  ({ POST } = await import('../src/app/api/v1/client-error/route'));
});

function req(body: unknown) {
  return new Request('http://localhost/api/v1/client-error', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

describe('前端错误上报', () => {
  it('合法上报写入 audit_log（action=client.error）', async () => {
    const res = await POST(req({ message: 'Cannot read x', digest: 'abc123', path: '/read' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.received).toBe(true);

    const rows = audit.recent(10, 'client.error');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.targetId).toBe('/read');
    expect(rows[0]!.result).toBe('failed');
    expect((rows[0]!.detail as { digest: string }).digest).toBe('abc123');
  });

  it('缺 message 返回 422', async () => {
    const res = await POST(req({ digest: 'x' }));
    expect(res.status).toBe(422);
  });

  it('message 超长被拒', async () => {
    const res = await POST(req({ message: 'x'.repeat(400) }));
    expect(res.status).toBe(422);
  });

  it('响应带 x-request-id，便于与日志串联', async () => {
    const res = await POST(req({ message: 'boom' }));
    expect(res.headers.get('x-request-id')).toMatch(/^req_/);
  });

  it('不落用户数据（detail 只含 message/digest/stack）', async () => {
    await POST(req({ message: 'err', digest: 'd1', path: '/games/2048', stack: 'at foo()' }));
    const row = audit.recent(1, 'client.error')[0]!;
    const detail = row.detail as Record<string, unknown>;
    expect(Object.keys(detail).sort()).toEqual(['digest', 'message', 'stack']);
  });
});
