import { describe, expect, it } from 'vitest';

import {
  addRandom,
  bestTile,
  canMove,
  cloneGrid,
  createGrid,
  emptyGrid,
  hasWon,
  slide,
  type Grid
} from '@/modules/games/logic/2048';

const grid = (rows: number[][]): Grid => rows.map((row) => row.slice());

const row0 = (g: Grid): number[] => g[0] ?? [];

describe('2048 · 棋盘与落子', () => {
  it('emptyGrid 生成全零方阵', () => {
    const empty = emptyGrid(4);
    expect(empty).toHaveLength(4);
    expect(empty.every((row) => row.length === 4)).toBe(true);
    expect(bestTile(empty)).toBe(0);
  });

  it('cloneGrid 是浅拷贝，改副本不影响原盘', () => {
    const source = grid([
      [2, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0]
    ]);
    const copy = cloneGrid(source);
    const copyRow = copy[0];
    expect(copyRow).toBeDefined();
    if (copyRow) copyRow[0] = 8;
    expect(source[0]?.[0]).toBe(2);
  });

  it('addRandom 按注入的 rand 落在首个空格并给出 2', () => {
    const seq = [0, 0.5];
    const rand = () => seq.shift() ?? 0;
    const next = addRandom(emptyGrid(2), rand);
    expect(next[0]?.[0]).toBe(2);
    expect(bestTile(next)).toBe(2);
  });

  it('addRandom 的第二次取值决定 2 还是 4', () => {
    const seq = [0.99, 0.95];
    const rand = () => seq.shift() ?? 0;
    const next = addRandom(emptyGrid(2), rand);
    // 空格顺序为 (0,0)(1,0)(0,1)(1,1)，0.99 → 最后一格
    expect(next[1]?.[1]).toBe(4);
  });

  it('createGrid 开局恰好两个方块', () => {
    const values = createGrid(4).flat().filter((value) => value !== 0);
    expect(values).toHaveLength(2);
  });
});

describe('2048 · 合并规则', () => {
  it('同值相邻只合并一次：[2,2,2,2] → [4,4,0,0]，得 8 分', () => {
    const result = slide(
      grid([
        [2, 2, 2, 2],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0]
      ]),
      'left'
    );
    expect(row0(result.grid)).toEqual([4, 4, 0, 0]);
    expect(result.gained).toBe(8);
    expect(result.moved).toBe(true);
  });

  it('不产生连锁合并：[4,4,8,0] → [8,8,0,0]，只加 8 分', () => {
    const result = slide(
      grid([
        [4, 4, 8, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0]
      ]),
      'left'
    );
    expect(row0(result.grid)).toEqual([8, 8, 0, 0]);
    expect(result.gained).toBe(8);
  });

  it('不同值不相邻时先挤压再合并：[2,0,2,4] → [4,4,0,0]', () => {
    const result = slide(
      grid([
        [2, 0, 2, 4],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0]
      ]),
      'left'
    );
    expect(row0(result.grid)).toEqual([4, 4, 0, 0]);
    expect(result.gained).toBe(4);
  });

  it('向右移动时靠右对齐并合并：[2,2,2,0] → [0,0,2,4]', () => {
    const result = slide(
      grid([
        [2, 2, 2, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0]
      ]),
      'right'
    );
    expect(row0(result.grid)).toEqual([0, 0, 2, 4]);
    expect(result.gained).toBe(4);
  });

  it('向上移动在列内合并', () => {
    const result = slide(
      grid([
        [2, 0, 0, 0],
        [2, 0, 0, 0],
        [4, 0, 0, 0],
        [0, 0, 0, 0]
      ]),
      'up'
    );
    expect(result.grid.map((row) => row[0])).toEqual([4, 4, 0, 0]);
    expect(result.gained).toBe(4);
  });

  it('向下移动在列内靠下合并', () => {
    const result = slide(
      grid([
        [2, 0, 0, 0],
        [2, 0, 0, 0],
        [4, 0, 0, 0],
        [0, 0, 0, 0]
      ]),
      'down'
    );
    expect(result.grid.map((row) => row[0])).toEqual([0, 0, 4, 4]);
    expect(result.gained).toBe(4);
  });

  it('无位移时 moved 为 false 且不计分', () => {
    const result = slide(
      grid([
        [2, 4, 8, 16],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0]
      ]),
      'left'
    );
    expect(result.moved).toBe(false);
    expect(result.gained).toBe(0);
  });

  it('空盘滑动不改变任何格子', () => {
    const result = slide(emptyGrid(4), 'down');
    expect(result.moved).toBe(false);
    expect(bestTile(result.grid)).toBe(0);
  });
});

describe('2048 · 终局判定', () => {
  it('满盘且无相邻同值时无法移动', () => {
    const full = grid([
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [4, 2, 4, 2]
    ]);
    expect(canMove(full)).toBe(false);
  });

  it('有空格或能合并时仍可移动', () => {
    const withGap = grid([
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [4, 2, 4, 0]
    ]);
    expect(canMove(withGap)).toBe(true);

    const mergeable = grid([
      [2, 2, 4, 8],
      [4, 8, 16, 32],
      [8, 16, 32, 64],
      [16, 32, 64, 128]
    ]);
    expect(canMove(mergeable)).toBe(true);
  });

  it('出现 2048 即通关，1024 不通关', () => {
    const nearWin = emptyGrid(4);
    const target = nearWin[0];
    expect(target).toBeDefined();
    if (target) target[0] = 1024;
    expect(hasWon(nearWin)).toBe(false);
    if (target) target[0] = 2048;
    expect(hasWon(nearWin)).toBe(true);
    expect(bestTile(nearWin)).toBe(2048);
  });

  it('通关目标可按难度调整', () => {
    const g = emptyGrid(4);
    const row = g[0];
    if (row) row[1] = 1024;
    expect(hasWon(g, 1024)).toBe(true);
    expect(hasWon(g, 4096)).toBe(false);
  });
});

describe('2048 视觉（部署后修复）', () => {
  it('方块配色覆盖 2 到 4096 的常用档位', async () => {
    const src = await import('node:fs').then((m) =>
      m.readFileSync('src/modules/games/defs/2048.def.tsx', 'utf8')
    );
    for (const v of [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096]) {
      expect(src).toContain(`${v}: { bg:`);
    }
  });

  it('使用明确色阶而非 alpha 混合（深色主题下对比度稳定）', async () => {
    const src = await import('node:fs').then((m) =>
      m.readFileSync('src/modules/games/defs/2048.def.tsx', 'utf8')
    );
    // 不应再用 rgb(var(--brand) / 0.xx) 这种 alpha 写法
    expect(src).not.toMatch(/backgroundColor: `rgb\(var\(--brand\) \/ /);
    expect(src).toContain("bg: '#eee4da'");
  });

  it('空格用画布底色而非纯白 surface（避免棋盘上出现白色块）', async () => {
    const src = await import('node:fs').then((m) =>
      m.readFileSync('src/modules/games/defs/2048.def.tsx', 'utf8')
    );
    expect(src).toContain("value === 0 ? 'bg-[rgb(var(--canvas))]'");
  });

  it('数字位数多时字号自动缩小', async () => {
    const src = await import('node:fs').then((m) =>
      m.readFileSync('src/modules/games/defs/2048.def.tsx', 'utf8')
    );
    expect(src).toContain('digits >= 4');
    expect(src).toContain('digits === 3');
  });
});
