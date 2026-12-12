import { describe, expect, it } from 'vitest';

import {
  MIN_SCORE,
  START_SCORE,
  closeWrong,
  createState,
  flip,
  isComplete,
  scoreOf,
  type MemoryState
} from '@/modules/games/logic/memory';

const idsOfSymbol = (state: MemoryState, symbol: string): number[] =>
  state.cards.filter((card) => card.symbol === symbol).map((card) => card.id);

const firstTwoSymbols = (state: MemoryState): { a: string; b: string } => {
  const a = state.cards[0]?.symbol ?? '';
  const b = state.cards.find((card) => card.symbol !== a)?.symbol ?? '';
  return { a, b };
};

describe('记忆翻牌 · 牌堆', () => {
  it('createState 生成双份牌且洗牌后仍是同一多重集', () => {
    const state = createState(8, () => 0.5);
    expect(state.cards).toHaveLength(16);
    expect(state.totalPairs).toBe(8);
    expect(state.moves).toBe(0);
    expect(state.matchedPairs).toBe(0);
    expect(state.flipped).toEqual([]);

    const counts = new Map<string, number>();
    for (const card of state.cards) counts.set(card.symbol, (counts.get(card.symbol) ?? 0) + 1);
    expect(counts.size).toBe(8);
    expect([...counts.values()].every((count) => count === 2)).toBe(true);
  });

  it('id 唯一且互不相同', () => {
    const state = createState(6, () => 0.2);
    const ids = new Set(state.cards.map((card) => card.id));
    expect(ids.size).toBe(state.cards.length);
  });

  it('洗牌结果随 rand 变化', () => {
    const low = createState(4, () => 0).cards.map((card) => card.symbol).join('');
    const high = createState(4, () => 0.999).cards.map((card) => card.symbol).join('');
    expect(low).not.toBe(high);
  });
});

describe('记忆翻牌 · 翻牌与配对', () => {
  it('第一张只翻开，不计步', () => {
    const state = createState(4, () => 0);
    const id = state.cards[0]?.id ?? -1;
    const next = flip(state, id);
    expect(next.flipped).toEqual([id]);
    expect(next.moves).toBe(0);
    expect(next.cards.find((card) => card.id === id)?.flipped).toBe(true);
  });

  it('同一张牌重复翻开无效', () => {
    const start = createState(4, () => 0);
    const id = start.cards[0]?.id ?? -1;
    const once = flip(start, id);
    expect(flip(once, id)).toBe(once);
  });

  it('翻到同花色即配对消除并记一步', () => {
    const start = createState(4, () => 0);
    const symbol = start.cards[0]?.symbol ?? '';
    const ids = idsOfSymbol(start, symbol);
    const first = ids[0];
    const second = ids[1];
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    if (first === undefined || second === undefined) return;

    const opened = flip(start, first);
    const matched = flip(opened, second);

    expect(matched.moves).toBe(1);
    expect(matched.matchedPairs).toBe(1);
    expect(matched.flipped).toEqual([]);
    expect(matched.cards.find((card) => card.id === first)?.matched).toBe(true);
    expect(matched.cards.find((card) => card.id === second)?.matched).toBe(true);
  });

  it('已配对的牌不能再翻', () => {
    const start = createState(2, () => 0);
    const symbol = start.cards[0]?.symbol ?? '';
    const ids = idsOfSymbol(start, symbol);
    if (ids.length < 2) return;
    const matched = flip(flip(start, ids[0] ?? -1), ids[1] ?? -2);
    expect(flip(matched, ids[0] ?? -1)).toBe(matched);
  });

  it('不同花色翻开后保持打开，等 closeWrong 翻回', () => {
    const start = createState(4, () => 0);
    const { a, b } = firstTwoSymbols(start);
    const idA = idsOfSymbol(start, a)[0];
    const idB = idsOfSymbol(start, b)[0];
    if (idA === undefined || idB === undefined) return;

    const opened = flip(flip(start, idA), idB);
    expect(opened.moves).toBe(1);
    expect(opened.matchedPairs).toBe(0);
    expect(opened.flipped).toEqual([idA, idB]);

    const closed = closeWrong(opened);
    expect(closed.flipped).toEqual([]);
    expect(closed.cards.every((card) => !card.flipped)).toBe(true);
    expect(closed.moves).toBe(1);
  });

  it('待翻回期间不接受第三张牌', () => {
    const start = createState(4, () => 0);
    const { a, b } = firstTwoSymbols(start);
    const idA = idsOfSymbol(start, a)[0];
    const idB = idsOfSymbol(start, b)[0];
    const third = start.cards.find((card) => card.id !== idA && card.id !== idB)?.id ?? -1;
    if (idA === undefined || idB === undefined) return;

    const opened = flip(flip(start, idA), idB);
    expect(flip(opened, third)).toBe(opened);
  });

  it('全部配对后 isComplete 为真', () => {
    let state = createState(2, () => 0.3);
    const symbols = [...new Set(state.cards.map((card) => card.symbol))];
    for (const symbol of symbols) {
      const [a, b] = idsOfSymbol(state, symbol);
      if (a === undefined || b === undefined) continue;
      state = flip(flip(state, a), b);
    }
    expect(state.matchedPairs).toBe(state.totalPairs);
    expect(isComplete(state)).toBe(true);
    expect(isComplete(createState(2))).toBe(false);
  });
});

describe('记忆翻牌 · 计分', () => {
  it(`零步为 ${START_SCORE} 分`, () => {
    expect(scoreOf(createState(4))).toBe(START_SCORE);
  });

  it('每步 -20：5 步 900 分', () => {
    expect(scoreOf({ ...createState(4), moves: 5 })).toBe(900);
  });

  it('步数越多分越低，但设下限 100', () => {
    const tenMoves = scoreOf({ ...createState(4), moves: 10 });
    const fiftyMoves = scoreOf({ ...createState(4), moves: 50 });
    expect(tenMoves).toBe(800);
    expect(fiftyMoves).toBe(MIN_SCORE);
    expect(tenMoves).toBeGreaterThan(fiftyMoves);
  });
});
