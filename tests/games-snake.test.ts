import { describe, expect, it } from 'vitest';

import {
  FOOD_POINTS,
  createState,
  spawnFood,
  step,
  turn,
  type SnakeState
} from '@/modules/games/logic/snake';

const stateAt = (snake: SnakeState['snake'], dir: SnakeState['dir'], food: SnakeState['food']): SnakeState => ({
  width: 6,
  height: 6,
  snake,
  food,
  dir,
  score: 0,
  alive: true,
  ate: false
});

describe('贪吃蛇 · 初始状态与食物', () => {
  it('createState 给出水平三节蛇与合法食物', () => {
    const state = createState(10, 10, () => 0);
    expect(state.alive).toBe(true);
    expect(state.dir).toBe('right');
    expect(state.score).toBe(0);
    expect(state.snake).toHaveLength(3);
    expect(state.snake[0]).toEqual({ x: 5, y: 5 });
    expect(state.food).not.toBeNull();
  });

  it('食物不会落在蛇身上', () => {
    const state = createState(8, 8, () => 0.42);
    const food = state.food;
    expect(food).not.toBeNull();
    if (!food) return;
    expect(state.snake.some((segment) => segment.x === food.x && segment.y === food.y)).toBe(false);
  });

  it('spawnFood 在空格中选点，满盘返回 null', () => {
    const food = spawnFood([{ x: 0, y: 0 }], 2, 2, () => 0);
    expect(food).toEqual({ x: 1, y: 0 });

    const full = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 }
    ];
    expect(spawnFood(full, 2, 2, () => 0)).toBeNull();
  });
});

describe('贪吃蛇 · 转向', () => {
  it('禁止 180° 反向', () => {
    const state = createState(10, 10, () => 0);
    const turned = turn(state, 'left');
    expect(turned.dir).toBe('right');
    expect(turned).toBe(state);
  });

  it('允许垂直方向转向', () => {
    const state = createState(10, 10, () => 0);
    expect(turn(state, 'up').dir).toBe('up');
    expect(turn(turn(state, 'up'), 'down').dir).toBe('up');
  });

  it('同方向转向是空操作', () => {
    const state = createState(10, 10, () => 0);
    expect(turn(state, 'right')).toBe(state);
  });
});

describe('贪吃蛇 · 前进一步', () => {
  it('未吃食物时头前进、长度不变（尾随）', () => {
    const state = stateAt(
      [
        { x: 2, y: 2 },
        { x: 1, y: 2 },
        { x: 0, y: 2 }
      ],
      'right',
      { x: 5, y: 5 }
    );
    const next = step(state, () => 0);
    expect(next.alive).toBe(true);
    expect(next.snake[0]).toEqual({ x: 3, y: 2 });
    expect(next.snake).toHaveLength(3);
    expect(next.score).toBe(0);
    expect(next.ate).toBe(false);
  });

  it('撞墙判定死亡', () => {
    const state = stateAt(
      [
        { x: 5, y: 2 },
        { x: 4, y: 2 }
      ],
      'right',
      { x: 5, y: 5 }
    );
    const next = step(state);
    expect(next.alive).toBe(false);
    expect(next.score).toBe(0);
  });

  it('吃到食物 +10 分并变长', () => {
    const state = stateAt(
      [
        { x: 2, y: 2 },
        { x: 1, y: 2 },
        { x: 0, y: 2 }
      ],
      'right',
      { x: 3, y: 2 }
    );
    const next = step(state, () => 0);
    expect(next.alive).toBe(true);
    expect(next.ate).toBe(true);
    expect(next.score).toBe(FOOD_POINTS);
    expect(next.snake).toHaveLength(4);
    expect(next.food).not.toBeNull();
    if (next.food) {
      expect(next.snake.some((segment) => segment.x === next.food?.x && segment.y === next.food?.y)).toBe(
        false
      );
    }
  });

  it('撞到身体判死，但撞即将离开的尾巴不算', () => {
    const dead = step(
      stateAt(
        [
          { x: 2, y: 2 },
          { x: 3, y: 2 },
          { x: 3, y: 3 },
          { x: 2, y: 3 },
          { x: 1, y: 3 }
        ],
        'down',
        { x: 5, y: 5 }
      )
    );
    expect(dead.alive).toBe(false);

    const tailMove = step(
      stateAt(
        [
          { x: 2, y: 2 },
          { x: 3, y: 2 },
          { x: 3, y: 3 },
          { x: 2, y: 3 }
        ],
        'down',
        { x: 5, y: 5 }
      )
    );
    expect(tailMove.alive).toBe(true);
  });

  it('已死亡的状态不再移动', () => {
    const dead: SnakeState = {
      ...createState(6, 6, () => 0),
      alive: false
    };
    expect(step(dead)).toBe(dead);
  });
});
