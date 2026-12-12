import { expect, test } from '@playwright/test';

/**
 * API 契约冒烟（用 `request` fixture，不起浏览器）
 *
 * 只锁定对前端与内容完整性最关键的三条：
 * - 存活探针 + 书籍数量
 * - 章节完整性校验
 * - 写接口的入参校验（缺 roundId 必须 422）
 */

/** 符合 /^[a-z0-9-]{8,64}$/i 的匿名读者 ID */
const READER_ID = 'r-e2e-0000-0000';

test.describe('API 契约冒烟', () => {
  test('GET /api/v1/health 存活且内容已导入', async ({ request }) => {
    const res = await request.get('/api/v1/health');
    expect(res.status()).toBe(200);

    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.status).toBe('ok');

    // 书籍数量：以 /api/v1/books 为准（health 是存活探针，不保证暴露统计字段）
    const booksRes = await request.get('/api/v1/books');
    expect(booksRes.status()).toBe(200);
    const books = await booksRes.json();
    expect(books.ok).toBe(true);
    expect(books.data).toHaveLength(2);

    // 若 health 暴露了 books 统计，也必须是 2
    if (typeof body.data.books === 'number') {
      expect(body.data.books).toBe(2);
    }
  });

  test('GET /api/v1/books/xiyouji/verify 章节一致', async ({ request }) => {
    const res = await request.get('/api/v1/books/xiyouji/verify');
    expect(res.status()).toBe(200);

    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.consistent).toBe(true);
    expect(body.data.actualChapters).toBe(100);
    expect(body.data.missingChapters).toEqual([]);
  });

  test('POST /api/v1/scores 缺 roundId 返回 422', async ({ request }) => {
    const res = await request.post('/api/v1/scores', {
      headers: { 'x-reader-id': READER_ID },
      data: { gameId: '2048', score: 128 }
    });

    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe('validation_error');
  });
});
