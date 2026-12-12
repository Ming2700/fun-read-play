/**
 * 阅读主题注册表
 *
 * 扩展点（见 docs/ARCHITECTURE.md「扩展点」/「阅读主题」）：
 * 新增主题 = 在 `readerThemes` 里 push 一条纯数据，并在 `src/app/globals.css`
 * 里为同名属性写好 CSS 变量覆盖。Reader 组件遍历注册表渲染按钮，不改组件代码。
 *
 * 本文件是纯数据 + 无副作用工具函数：
 * - 没有 'use client'，Server Component 与 Client Component 都能 import；
 * - 不依赖 React、不依赖 DOM 全局（`applyTheme` 只在传入的元素上读写属性）；
 * - `light` 是基线主题，不携带属性（清空属性即回到 `:root` 的默认变量）。
 */

/** 主题标识。新增主题时同时扩展这个联合类型。 */
export type ReadingThemeId = 'light' | 'sepia' | 'dark';

export interface ReadingTheme {
  /** 稳定标识，用于 localStorage 与注册表查找 */
  id: ReadingThemeId;
  /** 展示名（中文） */
  label: string;
  /** 应用到 documentElement 上的 data-* 属性，例如 { 'data-reading': 'sepia' } */
  dataAttrs: Record<string, string>;
}

/**
 * 主题用到的全部 data-* 属性名。
 * 切换主题时需要把这些属性整体重置，否则 sepia 与 dark 的属性会互相残留。
 */
export const THEME_ATTR_KEYS = ['data-reading', 'data-theme'] as const;

/** localStorage 键：读者选择的阅读主题 */
export const THEME_STORAGE_KEY = 'frp:read:theme';

/** 日间（基线）：不设置任何属性，回落到 globals.css 的 :root 变量 */
export const LIGHT_THEME: ReadingTheme = Object.freeze({
  id: 'light',
  label: '日间',
  dataAttrs: Object.freeze({}) as Record<string, string>
});

/** 护眼：米黄纸感 */
export const SEPIA_THEME: ReadingTheme = Object.freeze({
  id: 'sepia',
  label: '护眼',
  dataAttrs: Object.freeze({ 'data-reading': 'sepia' }) as Record<string, string>
});

/** 夜间：深色底 */
export const DARK_THEME: ReadingTheme = Object.freeze({
  id: 'dark',
  label: '夜间',
  dataAttrs: Object.freeze({ 'data-theme': 'dark' }) as Record<string, string>
});

/** 未选择 / 选择非法时使用的主题 */
export const DEFAULT_THEME: ReadingTheme = LIGHT_THEME;

export const DEFAULT_THEME_ID: ReadingThemeId = DEFAULT_THEME.id;

/** 注册表：Reader 的主题按钮按此顺序渲染 */
export const readerThemes: readonly ReadingTheme[] = Object.freeze([
  LIGHT_THEME,
  SEPIA_THEME,
  DARK_THEME
]);

/**
 * 按 id 取主题；未知 / 空 id 返回默认主题（永不抛错，便于直接喂 localStorage 的脏值）。
 */
export function getTheme(id: string | null | undefined): ReadingTheme {
  if (!id) return DEFAULT_THEME;
  const found = readerThemes.find((theme) => theme.id === id);
  return found ?? DEFAULT_THEME;
}

/** 判断一个值是否是已注册的主题 id */
export function isReadingThemeId(id: string | null | undefined): id is ReadingThemeId {
  if (!id) return false;
  return readerThemes.some((theme) => theme.id === id);
}

/**
 * 把主题写到目标元素（通常是 document.documentElement）：
 * 先清空其它主题的属性，再写当前主题的属性，避免属性残留。
 */
export function applyTheme(root: HTMLElement, theme: ReadingTheme | string): void {
  const resolved = typeof theme === 'string' ? getTheme(theme) : theme;

  for (const key of THEME_ATTR_KEYS) {
    const value = Object.prototype.hasOwnProperty.call(resolved.dataAttrs, key)
      ? resolved.dataAttrs[key]
      : undefined;

    if (value === undefined) {
      root.removeAttribute(key);
    } else {
      root.setAttribute(key, value);
    }
  }
}
