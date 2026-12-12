/**
 * 2048 纯逻辑：零 DOM、零 React，便于单测与复用。
 *
 * 规则：
 * - 同值相邻合并，一次移动中每个格子只参与一次合并；
 * - 合并得分 = 合并后的数值（2+2 记 4 分）；
 * - 四向滑动；向左/上时按原顺序向索引 0 挤压，向右/下时先反转再挤压。
 */

export const GRID_SIZE = 4;
export const WIN_TILE = 2048;

export type Direction = 'up' | 'down' | 'left' | 'right';
/** 0 表示空格，其余为 2 的幂。 */
export type Grid = number[][];
export type Rand = () => number;

export interface SlideResult {
  grid: Grid;
  /** 本次移动的合并得分。 */
  gained: number;
  /** 是否有格子发生位移或合并。 */
  moved: boolean;
}

export function emptyGrid(size: number = GRID_SIZE): Grid {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
}

export function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => row.slice());
}

/** 找出所有空格坐标，供随机落子与测试使用。 */
export function emptyCells(grid: Grid): Array<{ x: number; y: number }> {
  const cells: Array<{ x: number; y: number }> = [];
  grid.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value === 0) cells.push({ x, y });
    });
  });
  return cells;
}

/**
 * 随机落子：90% 出 2，10% 出 4。
 * `rand` 注入让测试可复现（第一次取值选位置，第二次取值定数值）。
 */
export function addRandom(grid: Grid, rand: Rand = Math.random): Grid {
  const cells = emptyCells(grid);
  if (cells.length === 0) return cloneGrid(grid);

  const pick = Math.floor(rand() * cells.length);
  const cell = cells[Math.min(Math.max(pick, 0), cells.length - 1)];
  const next = cloneGrid(grid);
  if (!cell) return next;

  const row = next[cell.y];
  if (!row) return next;
  row[cell.x] = rand() < 0.9 ? 2 : 4;
  return next;
}

/** 单行向左挤压 + 合并。数值数组长度不变，末尾补 0。 */
function slideLine(line: readonly number[]): { line: number[]; gained: number; moved: boolean } {
  const packed = line.filter((value) => value !== 0);
  const out: number[] = [];
  let gained = 0;

  for (let i = 0; i < packed.length; i += 1) {
    const value = packed[i];
    if (value === undefined) continue;

    const nextValue = packed[i + 1];
    if (nextValue !== undefined && nextValue === value) {
      // 同值相邻只合并一次：跳过被吃掉的那一格。
      const merged = value * 2;
      out.push(merged);
      gained += merged;
      i += 1;
    } else {
      out.push(value);
    }
  }

  while (out.length < line.length) out.push(0);

  const moved = out.some((value, index) => value !== line[index]);
  return { line: out, gained, moved };
}

/**
 * 四向滑动。
 *
 * 行/列统一成「朝目的地排列」的线：向上/下取列，向右/下先反转，
 * 挤压完成后再反转写回，因此四个方向的合并规则完全一致。
 */
export function slide(grid: Grid, dir: Direction): SlideResult {
  const size = grid.length;
  const vertical = dir === 'up' || dir === 'down';
  const reversed = dir === 'right' || dir === 'down';
  const next = emptyGrid(size);
  let gained = 0;
  let moved = false;

  for (let i = 0; i < size; i += 1) {
    const line: number[] = [];
    for (let j = 0; j < size; j += 1) {
      const row = vertical ? j : i;
      const col = vertical ? i : j;
      line.push(grid[row]?.[col] ?? 0);
    }

    if (reversed) line.reverse();

    const result = slideLine(line);
    gained += result.gained;
    moved = moved || result.moved;

    if (reversed) result.line.reverse();

    for (let j = 0; j < size; j += 1) {
      const value = result.line[j] ?? 0;
      const row = vertical ? j : i;
      const col = vertical ? i : j;
      const target = next[row];
      if (target) target[col] = value;
    }
  }

  return { grid: next, gained, moved };
}

/** 是否还有可走的一步：有空格，或存在相邻同值。 */
export function canMove(grid: Grid): boolean {
  const size = grid.length;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const value = grid[y]?.[x] ?? 0;
      if (value === 0) return true;

      const right = grid[y]?.[x + 1];
      const down = grid[y + 1]?.[x];
      if (right !== undefined && right === value) return true;
      if (down !== undefined && down === value) return true;
    }
  }
  return false;
}

/** 是否通关（默认目标 2048，可按难度调高/调低）。 */
export function hasWon(grid: Grid, target: number = WIN_TILE): boolean {
  return bestTile(grid) >= target;
}

/** 当前最大方块。 */
export function bestTile(grid: Grid): number {
  let best = 0;
  for (const row of grid) {
    for (const value of row) {
      if (value > best) best = value;
    }
  }
  return best;
}

/** 开局：两个随机方块。 */
export function createGrid(size: number = GRID_SIZE, rand: Rand = Math.random): Grid {
  return addRandom(addRandom(emptyGrid(size), rand), rand);
}
