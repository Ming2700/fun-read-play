import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  DARK_THEME,
  DEFAULT_THEME,
  DEFAULT_THEME_ID,
  getTheme,
  isReadingThemeId,
  LIGHT_THEME,
  readerThemes,
  SEPIA_THEME,
  THEME_ATTR_KEYS,
  THEME_STORAGE_KEY
} from '@/modules/reading/themes';

const SOURCE_PATH = fileURLToPath(new URL('../src/modules/reading/themes.ts', import.meta.url));

describe('阅读主题注册表', () => {
  it('至少注册 3 个主题', () => {
    expect(readerThemes.length).toBeGreaterThanOrEqual(3);
  });

  it('id 唯一且非空', () => {
    const ids = readerThemes.map((theme) => theme.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.trim().length).toBeGreaterThan(0);
  });

  it('每个主题都有 label 与 dataAttrs', () => {
    for (const theme of readerThemes) {
      expect(typeof theme.label).toBe('string');
      expect(theme.label.trim().length).toBeGreaterThan(0);

      expect(typeof theme.dataAttrs).toBe('object');
      expect(theme.dataAttrs).not.toBeNull();
      expect(Array.isArray(theme.dataAttrs)).toBe(false);

      for (const [key, value] of Object.entries(theme.dataAttrs)) {
        expect(key.startsWith('data-')).toBe(true);
        expect(typeof value).toBe('string');
        expect(value.length).toBeGreaterThan(0);
      }
    }
  });

  it('内置 light / sepia / dark 三个主题按约定携带属性', () => {
    expect(readerThemes.map((theme) => theme.id)).toEqual(['light', 'sepia', 'dark']);

    expect(SEPIA_THEME.dataAttrs).toEqual({ 'data-reading': 'sepia' });
    expect(DARK_THEME.dataAttrs).toEqual({ 'data-theme': 'dark' });
    // light 是基线主题：不写属性，回落 :root 默认变量
    expect(LIGHT_THEME.dataAttrs).toEqual({});
    expect(LIGHT_THEME.label).toBe('日间');
  });

  it('主题属性名都覆盖在 THEME_ATTR_KEYS 里（切换时可整体重置）', () => {
    for (const theme of readerThemes) {
      for (const key of Object.keys(theme.dataAttrs)) {
        expect(THEME_ATTR_KEYS).toContain(key);
      }
    }
  });

  it('getTheme 命中注册表', () => {
    for (const theme of readerThemes) {
      expect(getTheme(theme.id)).toBe(theme);
    }
  });

  it('getTheme 对未知 id 返回默认主题', () => {
    expect(DEFAULT_THEME).toBe(LIGHT_THEME);
    expect(DEFAULT_THEME_ID).toBe('light');

    expect(getTheme('neon')).toBe(DEFAULT_THEME);
    expect(getTheme('')).toBe(DEFAULT_THEME);
    expect(getTheme(null)).toBe(DEFAULT_THEME);
    expect(getTheme(undefined)).toBe(DEFAULT_THEME);
    expect(getTheme('DARK')).toBe(DEFAULT_THEME); // 大小写敏感
  });

  it('isReadingThemeId 只认注册过的 id', () => {
    expect(isReadingThemeId('dark')).toBe(true);
    expect(isReadingThemeId('light')).toBe(true);
    expect(isReadingThemeId('neon')).toBe(false);
    expect(isReadingThemeId(null)).toBe(false);
  });

  it('主题存储键固定为 frp:read:theme', () => {
    expect(THEME_STORAGE_KEY).toBe('frp:read:theme');
  });

  it('注册表是纯数据模块：无 use client，无 React 依赖', () => {
    const source = readFileSync(SOURCE_PATH, 'utf8');
    // 只匹配文件顶部的指令行，注释里提到这个词不算
    expect(source).not.toMatch(/^\s*(['"])use client\1;?\s*$/m);
    expect(source).not.toMatch(/from ['"]react['"]/);
  });
});
