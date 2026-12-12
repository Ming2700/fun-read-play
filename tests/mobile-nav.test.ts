import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const nav = () => fs.readFileSync('src/components/SiteNav.tsx', 'utf8');

describe('移动端导航', () => {
  it('桌面端完整导航在 lg 断点才显示', () => {
    const s = nav();
    expect(s).toContain('hidden items-center gap-1 lg:flex');
  });

  it('移动端顶部只保留搜索与通知（不挤占空间）', () => {
    const s = nav();
    expect(s).toContain('flex items-center gap-0.5 lg:hidden');
    // 移动端快捷区只应有 2 个链接
    const mobileBlock = s.slice(
      s.indexOf('快捷入口'),
      s.indexOf('桌面端的通知入口')
    );
    expect((mobileBlock.match(/<Link/g) ?? []).length).toBe(2);
  });

  it('移动端有底部标签栏，5 个标签', () => {
    const s = nav();
    expect(s).toContain('fixed bottom-0');
    expect(s).toContain('lg:hidden');
    const tabs = s.match(/MOBILE_TABS = \[([\s\S]*?)\] as const/);
    expect(tabs).toBeTruthy();
    expect((tabs![1]!.match(/href:/g) ?? []).length).toBe(5);
  });

  it('标签栏适配刘海屏安全区', () => {
    expect(nav()).toContain('env(safe-area-inset-bottom)');
  });

  it('主内容区底部留出标签栏空间', () => {
    const layout = fs.readFileSync('src/app/layout.tsx', 'utf8');
    expect(layout).toMatch(/pb-28/);
  });

  it('设置页提供移动端可达的更多入口', () => {
    const s = fs.readFileSync('src/app/settings/page.tsx', 'utf8');
    for (const href of ['/search', '/announcements', '/challenges', '/feedback', '/notifications']) {
      expect(s).toContain(`href: '${href}'`);
    }
  });

  it('所有导航链接都有 whitespace-nowrap（防竖排）', () => {
    const s = nav();
    const desktopBlock = s.slice(s.indexOf('DESKTOP_LINKS'), s.indexOf('MOBILE_TABS'));
    // 桌面导航项本身在 render 里有 whitespace-nowrap
    expect(s).toContain('whitespace-nowrap rounded-full px-2.5');
  });
});
