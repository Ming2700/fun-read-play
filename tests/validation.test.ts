/**
 * zod 契约测试（不依赖 DB）
 *
 * 目的：API 写入类接口的第一道门就是这两个 schema，任何放宽/收紧都必须在这里可见。
 * 依据：src/lib/validation.ts + docs/API.md「校验」段落。
 */
import { describe, it, expect } from 'vitest';
import { progressInputSchema, scoreInputSchema } from '../src/lib/validation';

type SafeParseLike = {
  success: boolean;
  error?: { issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; code: string }> };
};

/** 断言解析失败，并且错误落在指定字段上（错误码只做参考，不锁死 zod 版本） */
function expectFail(result: SafeParseLike, field: string) {
  expect(result.success).toBe(false);
  const paths = (result.error?.issues ?? []).map((i) => i.path.join('.'));
  expect(paths).toContain(field);
}

describe('progressInputSchema', () => {
  it('合法输入通过，字段原样保留', () => {
    const out = progressInputSchema.safeParse({ bookId: 'xiyouji', chapterIdx: 12, percent: 0.95 });
    expect(out.success).toBe(true);
    expect(out.data).toEqual({ bookId: 'xiyouji', chapterIdx: 12, percent: 0.95 });
  });

  it('字符串数字被强转（前端 query/表单场景）', () => {
    const out = progressInputSchema.safeParse({ bookId: 'xiyouji', chapterIdx: '12', percent: '0.5' });
    expect(out.success).toBe(true);
    expect(out.data).toEqual({ bookId: 'xiyouji', chapterIdx: 12, percent: 0.5 });
  });

  it('percent 缺省时补 0', () => {
    const out = progressInputSchema.safeParse({ bookId: 'xiyouji', chapterIdx: 1 });
    expect(out.success).toBe(true);
    expect(out.data).toEqual({ bookId: 'xiyouji', chapterIdx: 1, percent: 0 });
  });

  it('边界值 chapterIdx=1 / percent=0 与 percent=1 通过', () => {
    expect(progressInputSchema.safeParse({ bookId: 'a', chapterIdx: 1, percent: 0 }).success).toBe(true);
    expect(progressInputSchema.safeParse({ bookId: 'a', chapterIdx: 1000, percent: 1 }).success).toBe(true);
  });

  it('chapterIdx=0 被拒绝（章节序号从 1 开始）', () => {
    expectFail(progressInputSchema.safeParse({ bookId: 'xiyouji', chapterIdx: 0 }), 'chapterIdx');
  });

  it('chapterIdx=1001 超上限被拒绝', () => {
    expectFail(progressInputSchema.safeParse({ bookId: 'xiyouji', chapterIdx: 1001 }), 'chapterIdx');
  });

  it('chapterIdx 非整数被拒绝', () => {
    expectFail(progressInputSchema.safeParse({ bookId: 'xiyouji', chapterIdx: 1.5 }), 'chapterIdx');
  });

  it('chapterIdx 为无法转换的字符串被拒绝', () => {
    expectFail(progressInputSchema.safeParse({ bookId: 'xiyouji', chapterIdx: '第一回' }), 'chapterIdx');
  });

  it('percent=-0.1 被拒绝', () => {
    expectFail(progressInputSchema.safeParse({ bookId: 'xiyouji', chapterIdx: 1, percent: -0.1 }), 'percent');
  });

  it('percent=1.5 被拒绝', () => {
    expectFail(progressInputSchema.safeParse({ bookId: 'xiyouji', chapterIdx: 1, percent: 1.5 }), 'percent');
  });

  it('bookId 含空格被拒绝', () => {
    expectFail(progressInputSchema.safeParse({ bookId: 'xi you ji', chapterIdx: 1 }), 'bookId');
  });

  it('bookId 含中文被拒绝（与 content 目录命名约定一致）', () => {
    expectFail(progressInputSchema.safeParse({ bookId: '西游记', chapterIdx: 1 }), 'bookId');
  });

  it('bookId 含非法符号被拒绝', () => {
    expectFail(progressInputSchema.safeParse({ bookId: 'xiyouji/../etc', chapterIdx: 1 }), 'bookId');
  });

  it('bookId 为空串被拒绝', () => {
    expectFail(progressInputSchema.safeParse({ bookId: '', chapterIdx: 1 }), 'bookId');
  });

  it('bookId 超过 64 字符被拒绝', () => {
    expectFail(progressInputSchema.safeParse({ bookId: 'a'.repeat(65), chapterIdx: 1 }), 'bookId');
  });
});

describe('scoreInputSchema', () => {
  it('缺少 roundId 时拒绝（幂等键必填）', () => {
    const out = scoreInputSchema.safeParse({ gameId: '2048', score: 100, difficulty: 'normal' });
    expect(out.success).toBe(false);
  });

  it('合法输入通过，meta 透传', () => {
    const out = scoreInputSchema.safeParse({
      gameId: '2048',
      score: 1200,
      difficulty: 'hard',
      roundId: 'round-test-0001',
      meta: { tiles: 64 }
    });
    expect(out.success).toBe(true);
    expect(out.data).toMatchObject({ gameId: '2048', score: 1200, difficulty: 'hard', meta: { tiles: 64 } });
  });

  it('difficulty 缺省补 normal', () => {
    const out = scoreInputSchema.safeParse({ gameId: '2048',
      roundId: 'round-test-0002', score: 10 });
    expect(out.success).toBe(true);
    expect(out.data).toMatchObject({ difficulty: 'normal' });
  });

  it('score 字符串数字被强转', () => {
    const out = scoreInputSchema.safeParse({ gameId: '2048',
      roundId: 'round-test-0002', score: '1200' });
    expect(out.success).toBe(true);
    expect(out.data).toMatchObject({ score: 1200 });
  });

  it('score=-1 被拒绝', () => {
    expectFail(scoreInputSchema.safeParse({ gameId: '2048',
      roundId: 'round-test-0002', score: -1 }), 'score');
  });

  it('score 超上限 10,000,000 被拒绝', () => {
    expectFail(scoreInputSchema.safeParse({ gameId: '2048',
      roundId: 'round-test-0002', score: 10_000_001 }), 'score');
  });

  it('score=10,000,000 边界通过', () => {
    expect(scoreInputSchema.safeParse({ gameId: '2048',
      roundId: 'round-test-0002', score: 10_000_000 }).success).toBe(true);
  });

  it('score 非整数被拒绝', () => {
    expectFail(scoreInputSchema.safeParse({ gameId: '2048',
      roundId: 'round-test-0002', score: 1.5 }), 'score');
  });

  it('difficulty 非枚举值被拒绝', () => {
    expectFail(scoreInputSchema.safeParse({ gameId: '2048',
      roundId: 'round-test-0002', score: 10, difficulty: 'insane' }), 'difficulty');
  });

  it('缺少 gameId 被拒绝', () => {
    expectFail(scoreInputSchema.safeParse({ score: 10 }), 'gameId');
  });

  it('gameId 空串被拒绝', () => {
    expectFail(scoreInputSchema.safeParse({ gameId: '', score: 10 }), 'gameId');
  });

  it('meta 必须是对象（数组/字符串被拒绝）', () => {
    expectFail(scoreInputSchema.safeParse({ gameId: '2048',
      roundId: 'round-test-0002', score: 10, meta: 'nope' }), 'meta');
  });
});
