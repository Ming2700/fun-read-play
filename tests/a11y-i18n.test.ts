import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { t, messages, DEFAULT_LOCALE } from '../src/lib/i18n';

describe('无障碍审计', () => {
  it('静态检查 0 问题（退出码 0）', () => {
    // 脚本在有问题时 exit 1
    expect(() => execFileSync('node', ['scripts/a11y-audit.mjs'], { stdio: 'pipe' })).not.toThrow();
  });

  it('审计脚本覆盖 5 类规则', () => {
    const s = fs.readFileSync('scripts/a11y-audit.mjs', 'utf8');
    for (const rule of ['img-alt', 'button-icon-label', 'clickable-noninteractive', 'input-label', 'hardcoded-color']) {
      expect(s).toContain(rule);
    }
  });
});

describe('国际化', () => {
  it('词典含导航与常用动作', () => {
    const zh = messages('zh-CN');
    for (const k of ['nav.home', 'nav.games', 'nav.read', 'nav.profile', 'action.login', 'action.save']) {
      expect(zh[k as keyof typeof zh]).toBeTruthy();
    }
  });

  it('中英键集合一致', () => {
    expect(Object.keys(messages('en')).sort()).toEqual(Object.keys(messages('zh-CN')).sort());
  });

  it('t() 默认中文，未知 key 回退为 key', () => {
    expect(t('nav.home')).toBe('首页');
    expect(DEFAULT_LOCALE).toBe('zh-CN');
    // @ts-expect-error 故意非法 key
    expect(t('nope')).toBe('nope');
  });

  it('语言切换组件存在且持久化', () => {
    const s = fs.readFileSync('src/components/LocaleToggle.tsx', 'utf8');
    expect(s).toContain('setLocale');
    expect(s).toContain('zh-CN');
    expect(s).toContain("'en'");
  });

  it('导航使用词典而非硬编码中文', () => {
    const s = fs.readFileSync('src/components/SiteNav.tsx', 'utf8');
    // 桌面导航通过 t(label) 渲染，label 是词典 key
    expect(s).toContain('{t(l.label)}');
    expect(s).toContain("label: 'nav.home'");
    // 桌面导航不应硬编码中文（移动端底部 5 标签是固定短文案，不参与 i18n）
    const desktopBlock = s.slice(s.indexOf('DESKTOP_LINKS'), s.indexOf('MOBILE_TABS'));
    expect(desktopBlock).not.toMatch(/label: '[\u4e00-\u9fa5]/);
  });
});
