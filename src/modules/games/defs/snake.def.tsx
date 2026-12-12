'use client';

/**
 * 贪吃蛇客户端组件。
 * 逻辑来自 `../logic/snake`（纯函数），这里只驱动定时器、输入与渲染。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { createState, step, turn, type Direction, type SnakeState } from '../logic/snake';
import type { Difficulty, GameProps } from '../types';
import { GameOverlay, StatChip, useHighScore, useSwipe } from './shared';

const HIGH_KEY = 'frp:high:snake';

const BOARDS: Record<Difficulty, number> = { easy: 16, normal: 20, hard: 24 };
const SPEEDS: Record<Difficulty, number> = { easy: 190, normal: 130, hard: 90 };

const DIR_BUTTONS: Array<{ dir: Direction; label: string; grid: string }> = [
  { dir: 'up', label: '↑', grid: 'col-start-2 row-start-1' },
  { dir: 'left', label: '←', grid: 'col-start-1 row-start-2' },
  { dir: 'down', label: '↓', grid: 'col-start-2 row-start-2' },
  { dir: 'right', label: '→', grid: 'col-start-3 row-start-2' }
];

export function SnakeGame({ difficulty, onFinish, playerLabel }: GameProps) {
  const size = BOARDS[difficulty];
  const speed = SPEEDS[difficulty];

  // 固定种子：SSR 与水合首帧一致；挂载后的 restart 再用 Math.random 洗点。
  const [state, setState] = useState<SnakeState>(() => createState(size, size, () => 0));
  const [paused, setPaused] = useState(false);
  const [best, submitBest] = useHighScore(HIGH_KEY);
  const queueRef = useRef<Direction | null>(null);
  const finishedRef = useRef(false);

  const restart = useCallback(() => {
    finishedRef.current = false;
    queueRef.current = null;
    setPaused(false);
    setState(createState(size, size));
  }, [size]);

  // 难度切换时换棋盘并重开。
  useEffect(() => {
    restart();
  }, [restart]);

  const queue = useCallback((dir: Direction) => {
    queueRef.current = dir;
  }, []);

  const togglePause = useCallback(() => {
    setPaused((prev) => !prev);
  }, []);

  // 键盘：方向键 / WASD 转向，空格暂停。
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();

      if (event.code === 'Space' || key === ' ') {
        event.preventDefault();
        togglePause();
        return;
      }

      const keyMap: Record<string, Direction> = {
        arrowleft: 'left',
        a: 'left',
        arrowright: 'right',
        d: 'right',
        arrowup: 'up',
        w: 'up',
        arrowdown: 'down',
        s: 'down'
      };
      const dir = keyMap[key];
      if (!dir) return;
      event.preventDefault();
      queue(dir);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [queue, togglePause]);

  // 游戏循环：暂停或死亡时停止。
  useEffect(() => {
    if (paused || !state.alive) return;

    const timer = window.setInterval(() => {
      setState((prev) => {
        if (!prev.alive) return prev;
        const dir = queueRef.current;
        queueRef.current = null;
        return step(dir ? turn(prev, dir) : prev);
      });
    }, speed);

    return () => window.clearInterval(timer);
  }, [paused, speed, state.alive]);

  const filled = state.food === null && state.snake.length >= size * size;
  const over = !state.alive || filled;

  // 结束 / 通关上报一次。
  useEffect(() => {
    if (!over || finishedRef.current) return;
    finishedRef.current = true;
    submitBest(state.score);
    onFinish(state.score, {
      game: 'snake',
      difficulty,
      result: filled ? 'won' : 'over',
      length: state.snake.length
    });
  }, [difficulty, filled, onFinish, over, state.score, state.snake.length, submitBest]);

  const swipe = useSwipe(queue);

  const cells = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = state.snake.findIndex((segment) => segment.x === x && segment.y === y);
      const food = state.food !== null && state.food.x === x && state.food.y === y;
      const background =
        index === 0
          ? 'rgb(var(--brand))'
          : index > 0
            ? 'rgb(var(--brand) / 0.55)'
            : food
              ? 'rgb(var(--accent))'
              : 'rgb(var(--muted) / 0.18)';

      cells.push(
        <div
          key={`${x}-${y}`}
          className={index === 0 || food ? 'rounded-[3px]' : 'rounded-[1px]'}
          style={{ backgroundColor: background }}
        />
      );
    }
  }

  return (
    <section className="mx-auto w-full max-w-sm select-none" aria-label="贪吃蛇游戏">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold text-[rgb(var(--ink))]">贪吃蛇</h3>
          <p className="text-xs text-[rgb(var(--muted))]">
            {playerLabel ? `${playerLabel} · ` : ''}
            {size}×{size} · 长度 {state.snake.length}
          </p>
        </div>
        <div className="flex gap-2">
          <StatChip label="得分" value={state.score} accent />
          <StatChip label="最高" value={best} />
        </div>
      </header>

      <div
        className="relative touch-none rounded-2xl bg-[rgb(var(--surface))] p-1.5"
        onTouchStart={swipe.onTouchStart}
        onTouchEnd={swipe.onTouchEnd}
      >
        <div
          className="grid gap-[2px]"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
          aria-hidden="true"
        >
          {cells}
        </div>

        {over ? (
          <GameOverlay
            title={filled ? '满屏通关！' : '撞到了'}
            detail={`得分 ${state.score} · 长度 ${state.snake.length}`}
            action="再来一局"
            onAction={restart}
          />
        ) : paused ? (
          <GameOverlay
            title="已暂停"
            detail="按空格或点继续"
            action="继续"
            onAction={togglePause}
            secondary="重开"
            onSecondary={restart}
          />
        ) : null}
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="grid grid-cols-3 grid-rows-2 gap-1.5">
          {DIR_BUTTONS.map((item) => (
            <button
              key={item.dir}
              type="button"
              aria-label={`向${item.dir}转向`}
              onClick={() => queue(item.dir)}
              className={`${item.grid} h-9 w-9 rounded-lg bg-[rgb(var(--surface))] text-sm font-semibold text-[rgb(var(--ink))] ring-1 ring-[rgb(var(--line))]`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col items-end gap-1">
          <p className="text-xs text-[rgb(var(--muted))]">方向键 / WASD · 空格暂停</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={togglePause}
              className="rounded-full bg-[rgb(var(--surface))] px-3 py-1.5 text-xs font-medium text-[rgb(var(--ink))] ring-1 ring-[rgb(var(--line))]"
            >
              {paused ? '继续' : '暂停'}
            </button>
            <button
              type="button"
              onClick={restart}
              className="rounded-full bg-[rgb(var(--brand))] px-3 py-1.5 text-xs font-medium text-[rgb(var(--surface))]"
            >
              重开
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
