import type { Difficulty, GameMeta } from './types';

/**
 * 游戏元数据（纯数据，禁止出现 `'use client'`）。
 *
 * Server Component（游戏列表页、`GET /api/v1/games`）直接读这里；
 * 组件映射在 `./components.tsx`，两者分开是为了让 Server 端不把 React 组件打进依赖图。
 */

const ALL: Difficulty[] = ['easy', 'normal', 'hard'];

export const gameMetas: GameMeta[] = [
  {
    id: '2048',
    title: '2048',
    tagline: '同值合并，凑出 2048',
    description:
      '4×4 棋盘上的数字合并游戏。每次移动所有方块朝同一方向挤压，同值相邻的两块合并为双倍。合并得分累加，出现 2048 即通关；棋盘再无相邻同值且无空格时结束。',
    difficulties: ALL,
    controls: {
      keyboard: '方向键 / WASD 移动，空格暂停或继续',
      touch: '在棋盘上滑动：上滑、下滑、左滑、右滑'
    },
    rules: [
      '一次移动中每个方块最多参与一次合并',
      '同值相邻方块合并，得分等于合并后的数值',
      '两个新方块（2 或 4）在每次有效移动后随机出现',
      '无空格且无相邻同值即无法继续'
    ],
    scoring: '按合并得分累计；难度只影响通关目标（1024 / 2048 / 4096）',
    basePoints: 10,
    icon: '🔢'
  },
  {
    id: 'snake',
    title: '贪吃蛇',
    tagline: '一条蛇，越吃越长',
    description:
      '经典贪吃蛇。控制蛇头不断前进，吃到食物加 10 分并变长一节；撞墙或撞到自己的身体即结束。棋盘大小与移动速度随难度变化。',
    difficulties: ALL,
    controls: {
      keyboard: '方向键 / WASD 转向，空格暂停或继续',
      touch: '滑动屏幕转向，也可点方向按钮'
    },
    rules: [
      '不能 180° 掉头',
      '吃到食物 +10 分，蛇身变长一节',
      '撞墙或撞到身体即结束',
      '尾巴会让位，移动到即将离开的尾格不算撞到自己'
    ],
    scoring: '每个食物 10 分，分数随长度线性增长',
    basePoints: 12,
    icon: '🐍'
  },
  {
    id: 'memory',
    title: '记忆翻牌',
    tagline: '最少步数翻出所有配对',
    description:
      '成对的水果牌随机洗匀后背面朝上。每次翻开两张，同花色即消除，不同则翻回。全部配对完成即通关，步数越少分数越高。',
    difficulties: ALL,
    controls: {
      keyboard: 'Tab 聚焦牌面，回车 / 空格翻牌，空格暂停',
      touch: '点击牌面翻牌'
    },
    rules: [
      '每次翻开两张牌',
      '同花色配对成功并保持消除状态',
      '不同花色稍后自动翻回，算一步',
      '全部配对完成即通关'
    ],
    scoring: '起步 1000 分，每步 -20，最低 100',
    basePoints: 8,
    icon: '🃏'
  }
];

/** 列表页用：返回浅拷贝，避免调用方意外修改注册表。 */
export function listGameMetas(): GameMeta[] {
  return gameMetas.map((meta) => ({ ...meta }));
}

/** 按 id 取单个元数据。 */
export function getGameMeta(id: string): GameMeta | undefined {
  return gameMetas.find((meta) => meta.id === id);
}
