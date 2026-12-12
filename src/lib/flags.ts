/**
 * Feature Flags
 *
 * 来源：环境变量 NEXT_PUBLIC_FEATURE_FLAGS（逗号分隔）
 * 规则：出现即开启，未出现即关闭 —— 未完成功能默认对用户不可见。
 *
 * 用法：
 *   import { flags } from '@/lib/flags';
 *   if (flags.isOn('leaderboard')) { ... }
 *
 * 新增一个 flag：在下方 FeatureFlag 联合类型里加名字，然后写进 .env.example。
 */

export type FeatureFlag =
  | 'leaderboard'
  | 'comments'
  | 'bookmarks'
  | 'admin_import'
  | 'daily_challenge';

const raw = process.env.NEXT_PUBLIC_FEATURE_FLAGS ?? '';

const active = new Set(
  raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
);

export const flags = {
  isOn(flag: FeatureFlag): boolean {
    return active.has(flag);
  },
  list(): FeatureFlag[] {
    return Array.from(active) as FeatureFlag[];
  },
  /** 供 UI 展示「开发中」标记用 */
  all(): Record<FeatureFlag, boolean> {
    const names: FeatureFlag[] = [
      'leaderboard',
      'comments',
      'bookmarks',
      'admin_import',
      'daily_challenge'
    ];
    return names.reduce(
      (acc, n) => ({ ...acc, [n]: active.has(n) }),
      {} as Record<FeatureFlag, boolean>
    );
  }
};
