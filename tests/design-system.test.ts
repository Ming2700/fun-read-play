import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const read = (p: string) => fs.readFileSync(p, 'utf8');

describe('设计系统', () => {
  it('基础组件齐全', () => {
    for (const f of ['Button', 'Card', 'Input', 'Badge', 'State']) {
      expect(fs.existsSync(`src/components/ui/${f}.tsx`)).toBe(true);
    }
    expect(fs.existsSync('src/components/ui/index.ts')).toBe(true);
  });

  it('Button 支持 variant/size/loading 且有焦点样式', () => {
    const s = read('src/components/ui/Button.tsx');
    expect(s).toContain("Variant = 'primary' | 'secondary' | 'ghost' | 'danger'");
    expect(s).toContain('focus-visible:outline');
    expect(s).toContain('aria-busy');
    expect(s).toContain('disabled');
  });

  it('三态组件有正确的语义属性', () => {
    const s = read('src/components/ui/State.tsx');
    expect(s).toContain('role="status"');
    expect(s).toContain('aria-live');
    expect(s).toContain('role="alert"');
  });

  it('Field 用 label 关联 input（无障碍）', () => {
    const s = read('src/components/ui/Input.tsx');
    expect(s).toContain('htmlFor={htmlFor}');
    // 使用方需给 input 传 id，Field 只负责 label 关联
    expect(s).toContain('label');
  });
});

describe('暗色模式', () => {
  it('globals.css 定义了 dark 变量', () => {
    const s = read('src/app/globals.css');
    expect(s).toMatch(/\[data-theme='dark'\]/);
    for (const v of ['--canvas', '--surface', '--ink', '--muted', '--line']) {
      expect(s).toContain(v);
    }
  });

  it('layout 有防闪烁内联脚本', () => {
    const s = read('src/app/layout.tsx');
    expect(s).toContain('frp:theme-mode');
    expect(s).toContain('prefers-color-scheme');
  });

  it('主题切换组件持久化到 localStorage', () => {
    const s = read('src/components/ThemeToggle.tsx');
    expect(s).toContain('localStorage.setItem');
    expect(s).toContain("'system'");
    expect(s).toContain('matchMedia');
  });

  it('页面无硬编码浅色背景（除游戏方块）', () => {
    const files = fs
      .readdirSync('src/app', { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.tsx'));
    const offenders: string[] = [];
    for (const f of files) {
      const s = read(`src/app/${f}`);
      if (/bg-white|text-black/.test(s)) offenders.push(f);
    }
    expect(offenders).toEqual([]);
  });
});

describe('PWA', () => {
  it('manifest 有 name/start_url/display/icons', () => {
    const s = read('src/app/manifest.ts');
    expect(s).toContain('start_url');
    expect(s).toContain("display: 'standalone'");
    expect(s).toContain('icons');
  });

  it('Service Worker 不缓存 API，导航失败回离线页', () => {
    const s = read('public/sw.js');
    expect(s).toContain("url.pathname.startsWith('/api/')");
    expect(s).toContain("request.mode === 'navigate'");
    expect(s).toContain('/offline');
  });

  it('离线页存在', () => {
    expect(fs.existsSync('src/app/offline/page.tsx')).toBe(true);
  });

  it('SW 仅生产环境注册', () => {
    const s = read('src/components/ServiceWorker.tsx');
    expect(s).toContain("process.env.NODE_ENV !== 'production'");
  });
});
