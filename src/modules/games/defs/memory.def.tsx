'use client';

/**
 * 记忆翻牌客户端组件。
 * 逻辑来自 `../logic/memory`（纯函数），这里只负责翻牌交互、延时翻回与结算。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { closeWrong, createState, flip, isComplete, scoreOf, type MemoryState } from '../logic/memory';
import type { Difficulty, GameProps } from '../types';
import { GameOverlay, StatChip, useHighScore } from './shared';

const HIGH_KEY = 'frp:high:memory';

const PAIRS: Record<Difficulty, number> = { easy: 6, normal: 8, hard: 10 };
const COLUMNS: Record<Difficulty, number> = { easy: 4, normal: 4, hard: 5 };
const WRONG_DELAY = 750;

export function MemoryGame({ difficulty, onFinish, playerLabel }: GameProps) {
  const pairs = PAIRS[difficulty];
  const columns = COLUMNS[difficulty];

  // 固定种子：SSR 与水合首帧一致；挂载后的 restart 再用 Math.random 洗牌。
  const [state, setState] = useState<MemoryState>(() => createState(pairs, () => 0));
  const [paused, setPaused] = useState(false);
  const [best, submitBest] = useHighScore(HIGH_KEY);
  const finishedRef = useRef(false);

  const restart = useCallback(() => {
    finishedRef.current = false;
    setPaused(false);
    setState(createState(pairs));
  }, [pairs]);

  // 难度变化时重建牌堆。
  useEffect(() => {
    restart();
  }, [restart]);

  // 两张不配对：延时翻回（暂停时挂起，继续后重新计时）。
  useEffect(() => {
    if (paused || state.flipped.length !== 2) return;
    const timer = window.setTimeout(() => {
      setState((prev) => closeWrong(prev));
    }, WRONG_DELAY);
    return () => window.clearTimeout(timer);
  }, [paused, state.flipped]);

  const handleFlip = useCallback(
    (id: number) => {
      if (paused) return;
      setState((prev) => {
        if (isComplete(prev)) return prev;
        return flip(prev, id);
      });
    },
    [paused]
  );

  const complete = isComplete(state);
  const score = scoreOf(state);

  useEffect(() => {
    if (!complete || finishedRef.current) return;
    finishedRef.current = true;
    submitBest(score);
    onFinish(score, {
      game: 'memory',
      difficulty,
      result: 'won',
      moves: state.moves,
      pairs: state.totalPairs
    });
  }, [complete, difficulty, onFinish, score, state.moves, state.totalPairs, submitBest]);

  return (
    <section className="mx-auto w-full max-w-sm select-none" aria-label="记忆翻牌游戏">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold text-[rgb(var(--ink))]">记忆翻牌</h3>
          <p className="text-xs text-[rgb(var(--muted))]">
            {playerLabel ? `${playerLabel} · ` : ''}
            {state.matchedPairs}/{state.totalPairs} 对 · {state.moves} 步
          </p>
        </div>
        <div className="flex gap-2">
          <StatChip label="得分" value={score} accent />
          <StatChip label="最高" value={best} />
        </div>
      </header>

      <div className="relative rounded-2xl bg-[rgb(var(--surface))] p-2">
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {state.cards.map((card) => {
            const visible = card.flipped || card.matched;
            return (
              <button
                key={card.id}
                type="button"
                aria-label={visible ? `牌面 ${card.symbol}` : '未翻开的牌'}
                aria-pressed={card.flipped}
                disabled={paused || complete || card.matched}
                onClick={() => handleFlip(card.id)}
                className={`flex aspect-square items-center justify-center rounded-lg text-2xl transition ${
                  card.matched
                    ? 'bg-[rgb(var(--brand))] text-[rgb(var(--surface))] opacity-70'
                    : visible
                      ? 'bg-[rgb(var(--muted))] text-[rgb(var(--ink))]'
                      : 'bg-[rgb(var(--surface))] text-[rgb(var(--muted))] ring-1 ring-[rgb(var(--line))]'
                }`}
              >
                {visible ? card.symbol : '?'}
              </button>
            );
          })}
        </div>

        {complete ? (
          <GameOverlay
            title="全部配对完成！"
            detail={`得分 ${score} · 步数 ${state.moves}`}
            action="再来一局"
            onAction={restart}
          />
        ) : paused ? (
          <GameOverlay
            title="已暂停"
            detail={`当前 ${score} 分`}
            action="继续"
            onAction={() => setPaused(false)}
            secondary="重开"
            onSecondary={restart}
          />
        ) : null}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-xs text-[rgb(var(--muted))]">点牌翻开，空格暂停 · 每步 -20 分</p>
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
