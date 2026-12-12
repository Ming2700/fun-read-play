import type { ComponentType } from 'react';

/**
 * 游戏领域类型。
 *
 * 这里只放「纯类型」，不放任何 React 运行时或副作用，
 * 以便 Server Component / API 路由可以安全地 `import type`。
 */

/** 难度。元数据与组件共用同一套取值，避免出现只有 UI 认识的字符串。 */
export type Difficulty = 'easy' | 'normal' | 'hard';

/** 操作说明，供游戏列表与详情页展示。 */
export interface GameControls {
  keyboard: string;
  touch: string;
}

/** 一局结束后回传的附加信息（写入分数 meta_json，不参与类型约束）。 */
export type GameResultMeta = Record<string, unknown>;

/**
 * 游戏元数据：纯数据，可被 Server Component 直接读取、可被 JSON 序列化。
 * 字段与 `GET /api/v1/games` 的返回结构对齐（description / icon 为站内扩展）。
 */
export interface GameMeta {
  id: string;
  title: string;
  tagline: string;
  description: string;
  difficulties: Difficulty[];
  controls: GameControls;
  rules: string[];
  scoring: string;
  basePoints: number;
  icon: string;
}

/** 所有游戏组件统一的 props 契约。 */
export interface GameProps {
  difficulty: Difficulty;
  onFinish: (score: number, meta?: GameResultMeta) => void;
  playerLabel?: string;
}

/**
 * 元数据 + 组件。
 *
 * 注意：该类型只能在客户端模块中使用（Component 是 React 组件），
 * Server Component 请使用 `GameMeta` 与 `./registry`。
 */
export interface GameDefinition extends GameMeta {
  Component: ComponentType<GameProps>;
}
