/**
 * 记忆翻牌纯逻辑：零 DOM、零 React。
 *
 * 一次「翻两张」记一步；起步 1000 分，每步 -20，最低 100。
 * 配对成功后两张保持消除状态；失败由 UI 延时调用 `closeWrong` 翻回。
 */

export type Rand = () => number;

export interface MemoryCard {
  id: number;
  symbol: string;
  flipped: boolean;
  matched: boolean;
}

export interface MemoryState {
  cards: MemoryCard[];
  /** 当前翻开、尚未结算的牌 id（0 或 2 张）。 */
  flipped: number[];
  moves: number;
  matchedPairs: number;
  totalPairs: number;
}

export const START_SCORE = 1000;
export const PENALTY_PER_MOVE = 20;
export const MIN_SCORE = 100;
export const SYMBOLS = ['🍎', '🍇', '🍉', '🍋', '🍒', '🍑', '🥝', '🍓', '🍍', '🥥'];

/** Fisher-Yates 洗牌，注入 rand 便于测试复现。 */
export function shuffle<T>(items: readonly T[], rand: Rand = Math.random): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.min(Math.max(Math.floor(rand() * (i + 1)), 0), i);
    const a = out[i];
    const b = out[j];
    if (a === undefined || b === undefined) continue;
    out[i] = b;
    out[j] = a;
  }
  return out;
}

/** 建立牌堆：`pairs` 对同花色的牌，洗牌后返回。 */
export function createState(pairs = 8, rand: Rand = Math.random): MemoryState {
  const total = Math.max(1, Math.min(Math.floor(pairs), SYMBOLS.length));
  const cards: MemoryCard[] = [];

  for (let i = 0; i < total; i += 1) {
    const symbol = SYMBOLS[i] ?? '⭐';
    cards.push({ id: cards.length, symbol, flipped: false, matched: false });
    cards.push({ id: cards.length, symbol, flipped: false, matched: false });
  }

  return {
    cards: shuffle(cards, rand),
    flipped: [],
    moves: 0,
    matchedPairs: 0,
    totalPairs: total
  };
}

function patch(
  cards: readonly MemoryCard[],
  id: number,
  changes: Partial<Omit<MemoryCard, 'id' | 'symbol'>>
): MemoryCard[] {
  return cards.map((card) => (card.id === id ? { ...card, ...changes } : card));
}

/**
 * 翻开一张牌。
 * 第一张只翻开；第二张立刻结算：配对则消除并 +1，未配对则等 UI 调用 `closeWrong`。
 */
export function flip(state: MemoryState, id: number): MemoryState {
  const card = state.cards.find((item) => item.id === id);
  if (!card || card.matched || card.flipped) return state;
  if (state.flipped.length >= 2) return state;

  if (state.flipped.length === 0) {
    return { ...state, cards: patch(state.cards, id, { flipped: true }), flipped: [id] };
  }

  const firstId = state.flipped[0];
  if (firstId === undefined) return state;
  const first = state.cards.find((item) => item.id === firstId);
  const moves = state.moves + 1;

  if (first && first.symbol === card.symbol) {
    const cards = patch(patch(state.cards, firstId, { matched: true, flipped: false }), id, {
      matched: true,
      flipped: false
    });
    return { ...state, cards, flipped: [], moves, matchedPairs: state.matchedPairs + 1 };
  }

  return { ...state, cards: patch(state.cards, id, { flipped: true }), flipped: [firstId, id], moves };
}

/** 两张不配对时翻回。 */
export function closeWrong(state: MemoryState): MemoryState {
  if (state.flipped.length < 2) return state;

  let cards = state.cards;
  for (const id of state.flipped) {
    cards = patch(cards, id, { flipped: false });
  }
  return { ...state, cards, flipped: [] };
}

/** 当前分数：1000 - 20 × 步数，最低 100。 */
export function scoreOf(state: MemoryState): number {
  return Math.max(MIN_SCORE, START_SCORE - state.moves * PENALTY_PER_MOVE);
}

/** 是否已全部配对。 */
export function isComplete(state: MemoryState): boolean {
  return state.totalPairs > 0 && state.matchedPairs >= state.totalPairs;
}
