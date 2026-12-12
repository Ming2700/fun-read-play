/**
 * 内置成就定义
 * 新增成就：在这里 push 一条 { id, title, description, icon, check } 即可。
 */
import type { AchievementDefinition } from './registry';

export const achievementDefs: AchievementDefinition[] = [
  {
    id: 'first_game',
    title: '初试身手',
    description: '完整玩完一局游戏',
    icon: '🎮',
    check: (ctx) => ctx.stats.gamesPlayed >= 1
  },
  {
    id: 'score_500',
    title: '手感不错',
    description: '单局拿到 500 分',
    icon: '🔥',
    check: (ctx: { stats: { bestScore: number } }) => ctx.stats.bestScore >= 500
  },
  {
    id: 'score_2000',
    title: '势不可挡',
    description: '单局拿到 2000 分',
    icon: '⚡',
    check: (ctx: { stats: { bestScore: number } }) => ctx.stats.bestScore >= 2000
  },
  {
    id: 'first_chapter',
    title: '开卷有益',
    description: '读完第一章',
    icon: '📖',
    check: (ctx: { stats: { chaptersRead: number } }) => ctx.stats.chaptersRead >= 1
  },
  {
    id: 'reader_10',
    title: '渐入佳境',
    description: '累计读到 10 章',
    icon: '📚',
    check: (ctx: { stats: { chaptersRead: number } }) => ctx.stats.chaptersRead >= 10
  },
  {
    id: 'reader_50',
    title: '手不释卷',
    description: '累计读到 50 章',
    icon: '🏛',
    check: (ctx: { stats: { chaptersRead: number } }) => ctx.stats.chaptersRead >= 50
  },
  {
    id: 'two_books',
    title: '博采众长',
    description: '同时读两本以上的书',
    icon: '🧭',
    check: (ctx: { stats: { booksStarted: number } }) => ctx.stats.booksStarted >= 2
  },
  {
    id: 'both_worlds',
    title: '劳逸结合',
    description: '既玩过游戏又读过书',
    icon: '🌤',
    check: (ctx: { stats: { gamesPlayed: number; chaptersRead: number } }) =>
      ctx.stats.gamesPlayed >= 1 && ctx.stats.chaptersRead >= 1
  },
  {
    id: 'points_100',
    title: '小有积蓄',
    description: '累计获得 100 积分',
    icon: '💎',
    check: (ctx: { stats: { points: number } }) => ctx.stats.points >= 100
  }
];
