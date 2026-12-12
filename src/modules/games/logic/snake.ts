/**
 * 贪吃蛇纯逻辑：零 DOM、零 React。
 *
 * 坐标系：x 向右、y 向下；`snake[0]` 恒为蛇头。
 */

export type Direction = 'up' | 'down' | 'left' | 'right';
export type Rand = () => number;

export interface Point {
  x: number;
  y: number;
}

export interface SnakeState {
  width: number;
  height: number;
  /** 头在前，尾在后。 */
  snake: Point[];
  /** 棋盘满时没有可放食物的位置，此时为 null。 */
  food: Point | null;
  dir: Direction;
  score: number;
  alive: boolean;
  /** 上一步是否吃到食物，供 UI 做反馈。 */
  ate: boolean;
}

export const FOOD_POINTS = 10;

const DELTAS: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};

export function isOpposite(a: Direction, b: Direction): boolean {
  return DELTAS[a].x + DELTAS[b].x === 0 && DELTAS[a].y + DELTAS[b].y === 0;
}

function samePoint(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y;
}

function keyOf(point: Point): string {
  return `${point.x},${point.y}`;
}

/** 在剩余空格中随机放食物；棋盘满返回 null。 */
export function spawnFood(
  snake: readonly Point[],
  width: number,
  height: number,
  rand: Rand = Math.random
): Point | null {
  const occupied = new Set(snake.map(keyOf));
  const free: Point[] = [];

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return null;

  const pick = Math.floor(rand() * free.length);
  return free[Math.min(Math.max(pick, 0), free.length - 1)] ?? null;
}

/** 初始状态：水平三节，头在中间，方向向右。 */
export function createState(width = 20, height = 20, rand: Rand = Math.random): SnakeState {
  const headX = Math.floor(width / 2);
  const headY = Math.floor(height / 2);
  const snake: Point[] = [{ x: headX, y: headY }];

  if (headX - 1 >= 0) snake.push({ x: headX - 1, y: headY });
  if (headX - 2 >= 0) snake.push({ x: headX - 2, y: headY });

  return {
    width,
    height,
    snake,
    food: spawnFood(snake, width, height, rand),
    dir: 'right',
    score: 0,
    alive: true,
    ate: false
  };
}

/** 转向：禁止 180° 反向，同向与非法输入都原样返回。 */
export function turn(state: SnakeState, dir: Direction): SnakeState {
  if (dir === state.dir) return state;
  if (isOpposite(state.dir, dir)) return state;
  return { ...state, dir };
}

/**
 * 前进一步。
 *
 * - 撞墙 / 撞到身体（不含即将离开的尾巴）判死；
 * - 吃到食物 +10 分并变长，同时在空格中重新放食物；
 * - 未吃到时长度不变（尾随）。
 */
export function step(state: SnakeState, rand: Rand = Math.random): SnakeState {
  if (!state.alive) return state;

  const head = state.snake[0];
  if (!head) return { ...state, alive: false, ate: false };

  const delta = DELTAS[state.dir];
  const nextHead: Point = { x: head.x + delta.x, y: head.y + delta.y };

  if (
    nextHead.x < 0 ||
    nextHead.y < 0 ||
    nextHead.x >= state.width ||
    nextHead.y >= state.height
  ) {
    return { ...state, alive: false, ate: false };
  }

  const eating = state.food !== null && samePoint(nextHead, state.food);
  // 不吃食物时尾巴会让位，撞尾巴不算死。
  const body = eating ? state.snake : state.snake.slice(0, -1);
  if (body.some((segment) => samePoint(segment, nextHead))) {
    return { ...state, alive: false, ate: false };
  }

  const snake = eating
    ? [nextHead, ...state.snake]
    : [nextHead, ...state.snake.slice(0, -1)];

  return {
    ...state,
    snake,
    food: eating ? spawnFood(snake, state.width, state.height, rand) : state.food,
    score: eating ? state.score + FOOD_POINTS : state.score,
    ate: eating,
    alive: true
  };
}
