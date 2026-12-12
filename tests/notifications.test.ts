import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';

let db: typeof import('../src/lib/db');
let repo: typeof import('../src/modules/notifications/repository');
let route: { GET: Function; POST: Function; DELETE: Function };

beforeEach(async () => {
  process.env.DATABASE_FILE = `/tmp/frp-notif-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.LOG_LEVEL = 'silent';
  vi.resetModules();
  db = await import('../src/lib/db');
  for (const f of ['001_init.sql', '002_audit_log.sql', '003_auth.sql', '004_bookmarks.sql', '005_notifications.sql']) {
    db.execScript(fs.readFileSync(`src/lib/db/migrations/${f}`, 'utf8'));
  }
  repo = await import('../src/modules/notifications/repository');
  route = await import('../src/app/api/v1/notifications/route');
});

const R = 'r-notif-0001';
const req = (method: string, path: string, body?: unknown, readerId: string | null = R) =>
  new Request(`http://localhost${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(readerId ? { 'x-reader-id': readerId } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });

describe('通知仓储', () => {
  it('发通知后可按时间倒序查询', () => {
    repo.pushNotification({ readerId: R, title: '第一条' });
    repo.pushNotification({ readerId: R, title: '第二条' });
    const items = repo.listNotifications(R);
    expect(items).toHaveLength(2);
    expect(items[0]!.title).toBe('第二条');
  });

  it('未读数正确', () => {
    repo.pushNotification({ readerId: R, title: 'a' });
    repo.pushNotification({ readerId: R, title: 'b' });
    expect(repo.unreadCount(R)).toBe(2);
  });

  it('标记单条已读', () => {
    const id = repo.pushNotification({ readerId: R, title: 'a' });
    expect(repo.markRead(R, id)).toBe(1);
    expect(repo.unreadCount(R)).toBe(0);
  });

  it('全部已读', () => {
    repo.pushNotification({ readerId: R, title: 'a' });
    repo.pushNotification({ readerId: R, title: 'b' });
    expect(repo.markRead(R)).toBe(2);
    expect(repo.unreadCount(R)).toBe(0);
  });

  it('跨读者隔离', () => {
    repo.pushNotification({ readerId: R, title: 'a' });
    expect(repo.listNotifications('r-other')).toHaveLength(0);
    expect(repo.unreadCount('r-other')).toBe(0);
  });
});

describe('通知 API', () => {
  it('GET 返回列表与未读数', async () => {
    repo.pushNotification({ readerId: R, title: 'hello' });
    const res = await route.GET(req('GET', '/api/v1/notifications'));
    const body = await res.json();
    expect(body.data.items).toHaveLength(1);
    expect(body.data.unread).toBe(1);
  });

  it('GET ?unread=1 只返回计数', async () => {
    repo.pushNotification({ readerId: R, title: 'x' });
    const res = await route.GET(req('GET', '/api/v1/notifications?unread=1'));
    expect((await res.json()).data).toEqual({ unread: 1 });
  });

  it('POST 全部已读', async () => {
    repo.pushNotification({ readerId: R, title: 'a' });
    const res = await route.POST(req('POST', '/api/v1/notifications', {}));
    const body = await res.json();
    expect(body.data.changed).toBe(1);
    expect(body.data.unread).toBe(0);
  });

  it('DELETE 删除通知', async () => {
    const id = repo.pushNotification({ readerId: R, title: 'a' });
    const res = await route.DELETE(req('DELETE', `/api/v1/notifications?id=${id}`));
    expect((await res.json()).data.removed).toBe(true);
  });

  it('缺身份 401', async () => {
    const res = await route.GET(req('GET', '/api/v1/notifications', undefined, null));
    expect(res.status).toBe(401);
  });
});
