'use client';

/**
 * 2048 客户端组件。
 * 逻辑全部来自 `../logic/2048`（纯函数），这里只负责状态、输入与渲染。
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

import {
  addRandom,
  bestTile,
  canMove,
  createGrid,
  hasWon,
  slide,
  type Direction,
  type Grid
} from '../logic/2048';
import type { Difficulty, GameProps } from '../types';
import { GameOverlay, StatChip, useHighScore, useSwipe } from './shared';

const SIZE = 4;
const HIGH_KEY = 'frp:high:2048';

interface Play {
  grid: Grid;
  score: number;
  moves: number;
}

const TARGETS: Record<Difficulty, number> = { easy: 1024, normal: 2048, hard: 4096 };

function freshPlay(): Play {
  return { grid: createGrid(SIZE), score: 0, moves: 0 };
}

/**
 * SSR/水合首帧用的确定性开局：固定种子，服务端与客户端渲染结果一致。
 * 挂载后再用 Math.random 生成真正的随机开局，避免水合不一致。
 */
function seedPlay(): Play {
  return { grid: createGrid(SIZE, () => 0), score: 0, moves: 0 };
}

/**
 * 方块配色：按数值分档，用明确的色阶而不是 alpha 混合。
 * alpha 叠加在不同主题底色上对比度不稳定，且低 alpha 在大屏上几乎看不出。
 */
const TILE_STYLES: Record<number, { bg: string; fg: string }> = {
  2: { bg: '#eee4da', fg: '#776e65' },
  4: { bg: '#ede0c8', fg: '#776e65' },
  8: { bg: '#f2b179', fg: '#ffffff' },
  16: { bg: '#f59563', fg: '#ffffff' },
  32: { bg: '#f67c5f', fg: '#ffffff' },
  64: { bg: '#f65e3b', fg: '#ffffff' },
  128: { bg: '#edcf72', fg: '#ffffff' },
  256: { bg: '#edcc61', fg: '#ffffff' },
  512: { bg: '#edc850', fg: '#ffffff' },
  1024: { bg: '#edc53f', fg: '#ffffff' },
  2048: { bg: '#edc22e', fg: '#ffffff' },
  4096: { bg: '#3c3a32', fg: '#ffffff' }
};

function tileStyle(value: number): CSSProperties {
  if (value === 0) return {};
  const palette = TILE_STYLES[value] ?? TILE_STYLES[4096]!;
  const digits = String(value).length;
  return {
    backgroundColor: palette.bg,
    color: palette.fg,
    fontSize: digits >= 4 ? '1rem' : digits === 3 ? '1.15rem' : '1.3rem'
  };
}

export function Game2048({ difficulty, onFinish, playerLabel }: GameProps) {
  const target = TARGETS[difficulty];
  const [play, setPlay] = useState<Play>(seedPlay);
  const [paused, setPaused] = useState(false);
  const [status, setStatus] = useState<'playing' | 'over' | 'won'>('playing');
  const [best, submitBest] = useHighScore(HIGH_KEY);
  // StrictMode 会重复执行 effect，用 ref 保证一局只上报一次。
  const finishedRef = useRef(false);

  const restart = useCallback(() => {
    finishedRef.current = false;
    setPlay(freshPlay());
    setPaused(false);
    setStatus('playing');
  }, []);

  // 挂载后随机化首局（客户端专属，避免与 SSR HTML 不一致）。
  useEffect(() => {
    setPlay(freshPlay());
  }, []);

  const move = useCallback(
    (dir: Direction) => {
      if (paused || status !== 'playing') return;
      setPlay((prev) => {
        const result = slide(prev.grid, dir);
        if (!result.moved) return prev;
        return {
          grid: addRandom(result.grid),
          score: prev.score + result.gained,
          moves: prev.moves + 1
        };
      });
    },
    [paused, status]
  );

  // 键盘：方向键 / WASD 移动，空格暂停。
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();

      if (event.code === 'Space' || key === ' ') {
        if (status !== 'playing') return;
        event.preventDefault();
        setPaused((prev) => !prev);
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
      move(dir);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [move, status]);

  // 结算：通关优先于无路可走。
  useEffect(() => {
    if (status !== 'playing' || finishedRef.current) return;
    if (hasWon(play.grid, target)) {
      finishedRef.current = true;
      setStatus('won');
      submitBest(play.score);
      onFinish(play.score, {
        game: '2048',
        difficulty,
        result: 'won',
        bestTile: bestTile(play.grid),
        moves: play.moves
      });
      return;
    }
    if (!canMove(play.grid)) {
      finishedRef.current = true;
      setStatus('over');
      submitBest(play.score);
      onFinish(play.score, {
        game: '2048',
        difficulty,
        result: 'over',
        bestTile: bestTile(play.grid),
        moves: play.moves
      });
    }
  }, [best, difficulty, onFinish, play, status, submitBest, target]);

  const swipe = useSwipe(move);

  const overlay =
    status === 'won'
      ? {
          title: `通关！${target}`,
          detail: `得分 ${play.score} · 步数 ${play.moves}`,
          action: '再来一局',
          onAction: restart
        }
      : status === 'over'
        ? {
            title: '无法移动',
            detail: `得分 ${play.score} · 最大方块 ${bestTile(play.grid)}`,
            action: '再来一局',
            onAction: restart
          }
        : paused
          ? { title: '已暂停', detail: '按空格或点继续', action: '继续', onAction: () => setPaused(false) }
          : null;

  return (
    <section className="mx-auto w-full max-w-sm select-none" aria-label="2048 游戏">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold text-[rgb(var(--ink))]">2048</h3>
          <p className="text-xs text-[rgb(var(--muted))]">
            {playerLabel ? `${playerLabel} · ` : ''}
            目标 {target}
          </p>
        </div>
        <div className="flex gap-2">
          <StatChip label="得分" value={play.score} accent />
          <StatChip label="最高" value={best} />
          <StatChip label="步数" value={play.moves} />
        </div>
      </header>

      <div
        className="relative touch-none rounded-2xl bg-[rgb(var(--muted))] p-2"
        onTouchStart={swipe.onTouchStart}
        onTouchEnd={swipe.onTouchEnd}
      >
        <div className="grid grid-cols-4 gap-2">
          {play.grid.map((row, y) =>
            row.map((value, x) => (
              <div
                key={`${x}-${y}`}
                style={tileStyle(value)}
                className={`flex aspect-square items-center justify-center rounded-lg font-bold tabular-nums transition-colors ${
                  value === 0 ? 'bg-[rgb(var(--canvas))]' : ''
                }`}
              >
                {value === 0 ? '' : value}
              </div>
            ))
          )}
        </div>

        {overlay ? (
          <GameOverlay
            title={overlay.title}
            detail={overlay.detail}
            action={overlay.action}
            onAction={overlay.onAction}
            secondary="重开"
            onSecondary={restart}
          />
        ) : null}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-xs text-[rgb(var(--muted))]">方向键 / WASD · 空格暂停 · 滑动棋盘</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setPaused((prev) => !prev)}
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
    </section>
  );
}
