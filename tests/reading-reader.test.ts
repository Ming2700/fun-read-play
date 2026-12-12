// @vitest-environment jsdom
import { createElement, StrictMode } from 'react';

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }));

// Reader 是 Next 客户端组件：这里只验证它自己的行为，路由与 Link 用最薄的替身
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock })
}));

vi.mock('next/link', async () => {
  const { createElement: h } = await import('react');
  return {
    __esModule: true,
    default: ({ href, children, ...rest }: { href: string; children?: unknown }) =>
      h('a', { href, ...rest }, children as never)
  };
});

import Reader, { type ReaderProps, type ReaderProgressResult } from '@/components/reading/Reader';

const BOOK_ID = 'xiyouji';

const baseProps: ReaderProps = {
  bookId: BOOK_ID,
  bookTitle: '西游记',
  index: 2,
  total: 100,
  title: '第二回 悟彻菩提真妙理 断魔归本合元神',
  content: '话说美猴王自登木筏。\n  飘洋过海，登界游方。\n\n忽至南赡部洲。',
  prev: 1,
  next: 3
};

const fetchMock = vi.fn();

function jsonResponse(body: unknown, ok = true): Response {
  return {
    ok,
    status: ok ? 200 : 500,
    json: async () => body
  } as unknown as Response;
}

function progressOk(data: ReaderProgressResult = { saved: true }): Response {
  return jsonResponse({ ok: true, data });
}

interface RecordedCall {
  url: string;
  headers: Record<string, string>;
  body: { bookId: string; chapterIdx: number; percent: number };
}

function recordedCalls(): RecordedCall[] {
  return fetchMock.mock.calls.map((call) => {
    const [url, init] = call as [string, RequestInit];
    return {
      url,
      headers: (init.headers ?? {}) as Record<string, string>,
      body: JSON.parse(String(init.body)) as RecordedCall['body']
    };
  });
}

function percentSequence(): number[] {
  return recordedCalls().map((call) => call.body.percent);
}

function setViewport({
  scrollHeight,
  innerHeight,
  scrollY
}: {
  scrollHeight: number;
  innerHeight: number;
  scrollY: number;
}): void {
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    configurable: true,
    get: () => scrollHeight
  });
  Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => innerHeight });
  Object.defineProperty(window, 'scrollY', {
    configurable: true,
    get: () => scrollY,
    set: () => {}
  });
}

function renderReader(overrides: Partial<ReaderProps> = {}): ReturnType<typeof render> {
  return render(createElement(Reader, { ...baseProps, ...overrides }));
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(progressOk());
  pushMock.mockReset();
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-reading');
  document.documentElement.removeAttribute('data-theme');
  // 默认视口：2000 字正文大约两屏，进入时只到 40%，不触发读完
  setViewport({ scrollHeight: 4000, innerHeight: 800, scrollY: 0 });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Reader 正文渲染', () => {
  it('按 \\n 拆段，用 .prose-cn 渲染，行首空白交给 CSS 缩进', () => {
    const { container } = renderReader();

    const paragraphs = container.querySelectorAll('.prose-cn p');
    expect(paragraphs).toHaveLength(3);
    expect(paragraphs[0]?.textContent).toBe('话说美猴王自登木筏。');
    expect(paragraphs[1]?.textContent).toBe('飘洋过海，登界游方。');
    expect(paragraphs[2]?.textContent).toBe('忽至南赡部洲。');

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(baseProps.title);
    expect(screen.getByText('第 2 回 / 共 100 回')).toBeTruthy();
  });

  it('空行与纯空白行不渲染成空段落', () => {
    const { container } = renderReader({ content: '一段。\n\n   \n二段。' });
    expect(container.querySelectorAll('.prose-cn p')).toHaveLength(2);
  });
});

describe('Reader 进度上报', () => {
  it('进入章节上报 0.05，带 x-reader-id 与 chapterIdx', async () => {
    renderReader();

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [call] = recordedCalls();
    expect(call?.url).toBe('/api/v1/progress');
    expect(call?.body).toEqual({ bookId: BOOK_ID, chapterIdx: 2, percent: 0.05 });
    expect(call?.headers['x-reader-id']).toMatch(/^r-[0-9a-f-]{36}$/i);

    // 读者 ID 落到 localStorage，后续章节复用同一个身份
    const stored = window.localStorage.getItem('frp:reader-id');
    expect(stored).toBe(call?.headers['x-reader-id']);
  });

  it('滚动到 92% 上报 0.95，同一章只上报一次', async () => {
    renderReader();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    setViewport({ scrollHeight: 4000, innerHeight: 800, scrollY: 3000 });
    fireEvent.scroll(window);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(percentSequence()).toEqual([0.05, 0.95]);

    fireEvent.scroll(window);
    fireEvent.scroll(window);
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('不足 92% 时不报读完', async () => {
    renderReader();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    setViewport({ scrollHeight: 4000, innerHeight: 800, scrollY: 1000 });
    fireEvent.scroll(window);
    await Promise.resolve();
    expect(percentSequence()).toEqual([0.05]);
  });

  it('接口返回 earnedPoints / unlocked 时显示提示（role=status）', async () => {
    fetchMock.mockResolvedValue(
      progressOk({
        saved: true,
        earnedPoints: true,
        unlocked: [{ id: 'first_chapter', title: '开卷有益', icon: '📖' }]
      })
    );

    renderReader();

    const status = screen.getByRole('status');
    await waitFor(() => {
      expect(status.textContent).toContain('本章积分已到账');
      expect(status.textContent).toContain('开卷有益');
    });
  });

  it('没有新积分/成就时不打扰读者', async () => {
    renderReader();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await Promise.resolve();
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('接口失败时静默降级，不抛错也不提示', async () => {
    fetchMock.mockRejectedValue(new Error('network down'));

    expect(() => renderReader()).not.toThrow();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('接口返回错误结构时不提示', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ ok: false, error: { code: 'no_reader', message: '缺少身份' } })
    );

    renderReader();
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await Promise.resolve();
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('StrictMode 下重复执行 effect 也只上报一次', async () => {
    render(createElement(StrictMode, null, createElement(Reader, { ...baseProps })));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(percentSequence()).toEqual([0.05]);
  });

  it('上报成功时回调 onProgress', async () => {
    const onProgress = vi.fn();
    renderReader({ onProgress });
    await waitFor(() => expect(onProgress).toHaveBeenCalledTimes(1));
    expect(onProgress.mock.calls[0]?.[0]).toEqual({ saved: true });
  });
});

describe('Reader 偏好：字号与主题', () => {
  it('A+ / A- 调整字号并写入 localStorage', async () => {
    renderReader();
    const target = document.querySelector('.prose-cn') as HTMLElement | null;
    expect(target?.style.fontSize).toBe('18px');

    fireEvent.click(screen.getByRole('button', { name: '放大字号' }));
    expect(target?.style.fontSize).toBe('20px');
    expect(window.localStorage.getItem('frp:read:font')).toBe('20');

    fireEvent.click(screen.getByRole('button', { name: '缩小字号' }));
    expect(target?.style.fontSize).toBe('18px');
    expect(window.localStorage.getItem('frp:read:font')).toBe('18');
  });

  it('字号夹在 14–26 之间，到边界禁用按钮', () => {
    window.localStorage.setItem('frp:read:font', '26');
    renderReader();

    const target = document.querySelector('.prose-cn') as HTMLElement | null;
    expect(target?.style.fontSize).toBe('26px');
    const plus = screen.getByRole('button', { name: '放大字号' }) as HTMLButtonElement;
    expect(plus.disabled).toBe(true);

    window.localStorage.setItem('frp:read:font', '999');
    cleanup();
    const second = renderReader();
    const clamped = second.container.querySelector('.prose-cn') as HTMLElement | null;
    expect(clamped?.style.fontSize).toBe('26px');
  });

  it('切换主题写 documentElement 的 data 属性并持久化', () => {
    renderReader();

    fireEvent.click(screen.getByRole('button', { name: '护眼' }));
    expect(document.documentElement.getAttribute('data-reading')).toBe('sepia');
    expect(document.documentElement.getAttribute('data-theme')).toBeNull();
    expect(window.localStorage.getItem('frp:read:theme')).toBe('sepia');

    fireEvent.click(screen.getByRole('button', { name: '夜间' }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-reading')).toBeNull();
    expect(window.localStorage.getItem('frp:read:theme')).toBe('dark');

    fireEvent.click(screen.getByRole('button', { name: '日间' }));
    expect(document.documentElement.getAttribute('data-reading')).toBeNull();
    expect(document.documentElement.getAttribute('data-theme')).toBeNull();
    expect(window.localStorage.getItem('frp:read:theme')).toBe('light');
  });

  it('挂载时恢复本地主题偏好', () => {
    window.localStorage.setItem('frp:read:theme', 'sepia');
    renderReader();
    expect(document.documentElement.getAttribute('data-reading')).toBe('sepia');
    const pressed = screen.getByRole('button', { name: '护眼' }).getAttribute('aria-pressed');
    expect(pressed).toBe('true');
  });
});

describe('Reader 章节导航', () => {
  it('上一回 / 下一回链接指向 /read/{bookId}/{index}', () => {
    renderReader();
    expect(screen.getByRole('link', { name: /上一回/ }).getAttribute('href')).toBe(
      '/read/xiyouji/1'
    );
    expect(screen.getByRole('link', { name: /下一回/ }).getAttribute('href')).toBe(
      '/read/xiyouji/3'
    );
  });

  it('首章禁用上一回，末章禁用下一回', () => {
    const { unmount } = renderReader({ index: 1, prev: null });
    expect(screen.queryByRole('link', { name: /上一回/ })).toBeNull();
    expect(screen.getByText('← 已是第一回')).toBeTruthy();
    unmount();

    renderReader({ index: 100, next: null });
    expect(screen.queryByRole('link', { name: /下一回/ })).toBeNull();
    expect(screen.getByText('已是最后一回 →')).toBeTruthy();
  });

  it('键盘 ← → 翻章', () => {
    renderReader();

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(pushMock).toHaveBeenLastCalledWith('/read/xiyouji/3');

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(pushMock).toHaveBeenLastCalledWith('/read/xiyouji/1');
  });

  it('首章按 ← 给出提示而不是跳转', () => {
    renderReader({ index: 1, prev: null });
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(pushMock).not.toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toContain('已经是第一回');
  });

  it('输入框内的方向键不触发翻章', () => {
    renderReader();
    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: 'ArrowRight' });
    expect(pushMock).not.toHaveBeenCalled();
    input.remove();
  });
});
