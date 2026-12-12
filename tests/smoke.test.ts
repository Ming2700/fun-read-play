import { describe, it, expect } from 'vitest';

describe('工程骨架', () => {
  it('类型系统与测试环境可用', () => {
    const sum = (a: number, b: number): number => a + b;
    expect(sum(1, 2)).toBe(3);
  });
});
