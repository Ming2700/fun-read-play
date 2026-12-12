'use client';

/**
 * 客户端组件映射表。
 *
 * 与 `metas.ts` 分离的原因见 `./registry.ts` 顶部注释：
 * Server Component 只读元数据，客户端按 id 取组件，两边不互相污染。
 */

import type { ComponentType } from 'react';

import type { GameProps } from './types';
import { Game2048 } from './defs/2048.def';
import { MemoryGame } from './defs/memory.def';
import { SnakeGame } from './defs/snake.def';

export const gameComponents: Record<string, ComponentType<GameProps>> = {
  '2048': Game2048,
  snake: SnakeGame,
  memory: MemoryGame
};

/** 按 id 取游戏组件；未注册时返回 undefined，由页面兜底 404 / 占位。 */
export function getGameComponent(id: string): ComponentType<GameProps> | undefined {
  return gameComponents[id];
}
