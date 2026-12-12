'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
// 显式 import React：vitest 的 esbuild 走 classic JSX 转换，需要 React 在作用域内（Next 会 tree-shake）
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  applyTheme,
  DEFAULT_THEME,
  getTheme,
  readerThemes,
  THEME_STORAGE_KEY,
  type ReadingTheme
} from '@/modules/reading/themes';

import ProgressBar from './ProgressBar';

/** localStorage 键：阅读字号（px） */
const FONT_STORAGE_KEY = 'frp:read:font';
/** localStorage 键：匿名读者 ID（r-<uuid>） */
const READER_ID_STORAGE_KEY = 'frp:reader-id';

const PROGRESS_ENDPOINT = '/api/v1/progress';

const FONT_MIN = 14;
const FONT_MAX = 26;
const FONT_STEP = 2;
const FONT_DEFAULT = 18;

/** 进入章节时上报的进度 */
const ENTER_PERCENT = 0.05;
/** 滚到阈值后上报的进度（服务端 >=0.9 视为读完，发放积分） */
const READ_PERCENT = 0.95;
/** 滚动到 92% 即视为读完本章 */
const READ_THRESHOLD = 0.92;
/** 提示自动消失时间 */
const NOTICE_TIMEOUT = 6000;

export interface UnlockedAchievement {
  id: string;
  title: string;
  icon?: string;
}

/** POST /api/v1/progress 的 data 段（见 docs/API.md） */
export interface ReaderProgressResult {
  saved?: boolean;
  earnedPoints?: boolean;
  unlocked?: UnlockedAchievement[];
}

interface ProgressPayload {
  bookId: string;
  chapterIdx: number;
  percent: number;
}

export interface ReaderProps {
  bookId: string;
  bookTitle: string;
  /** 当前章节序号（1 起） */
  index: number;
  /** 全书章节总数 */
  total: number;
  title: string;
  /** 章节正文，按 `\n` 分段 */
  content: string;
  /** 上一回序号，首章为 null */
  prev: number | null;
  /** 下一回序号，末章为 null */
  next: number | null;
  /** 进度上报成功后的回调（可选） */
  onProgress?: (data: ReaderProgressResult) => void;
}

/* ---------------------------------- 本地存储 --------------------------------- */

function readStoredString(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    // 隐私模式 / 禁用存储：静默降级为“没有偏好”
    return null;
  }
}

function writeStoredString(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // 写失败不影响阅读
  }
}

function clampFontSize(value: number): number {
  if (!Number.isFinite(value)) return FONT_DEFAULT;
  return Math.min(FONT_MAX, Math.max(FONT_MIN, Math.round(value)));
}

function parseFontSize(raw: string | null): number {
  if (raw === null) return FONT_DEFAULT;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return FONT_DEFAULT;
  return clampFontSize(parsed);
}

/**
 * 取匿名读者 ID：优先复用 localStorage，缺失时用 crypto.randomUUID() 生成 `r-<uuid>`。
 * 无 crypto（老浏览器 / 非安全上下文）时返回 null，调用方静默降级为不上报。
 */
function ensureReaderId(): string | null {
  const existing = readStoredString(READER_ID_STORAGE_KEY);
  if (existing) return existing;

  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : null;
  if (!uuid) return null;

  const readerId = `r-${uuid}`;
  writeStoredString(READER_ID_STORAGE_KEY, readerId);
  return readerId;
}

/* -------------------------------- 进度上报 --------------------------------- */

async function postProgress(payload: ProgressPayload): Promise<ReaderProgressResult | null> {
  const readerId = ensureReaderId();
  if (!readerId) return null;

  try {
    const response = await fetch(PROGRESS_ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-reader-id': readerId
      },
      body: JSON.stringify(payload),
      keepalive: true
    });

    if (!response.ok) return null;

    const body = (await response.json()) as { ok?: boolean; data?: ReaderProgressResult };
    if (!body || body.ok !== true || !body.data) return null;

    return body.data;
  } catch {
    // 网络错误 / 接口异常：静默降级，不打断阅读
    return null;
  }
}

/** 把上报结果翻译成一句给读者看的话；没有值得提示的内容返回 null */
function describeProgress(result: ReaderProgressResult): string | null {
  const parts: string[] = [];

  if (result.earnedPoints) parts.push('本章积分已到账');

  const unlocked = result.unlocked ?? [];
  if (unlocked.length > 0) {
    parts.push(`解锁成就：${unlocked.map((item) => item.title).join('、')}`);
  }

  return parts.length > 0 ? parts.join(' · ') : null;
}

/** 正文按 `\n` 拆段，去掉行首缩进（缩进交给 .prose-cn 的 text-indent） */
function splitParagraphs(content: string): string[] {
  return content
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s+/, '').trimEnd())
    .filter((line) => line.length > 0);
}

/* --------------------------------- 组件 ----------------------------------- */

const ghostButton =
  'rounded-md border border-[rgb(var(--line))] px-3 py-1.5 text-sm leading-none transition-colors hover:bg-[rgb(var(--surface))] focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-40';

const navLink =
  'rounded-md border border-[rgb(var(--line))] px-4 py-2 text-sm transition-colors hover:bg-[rgb(var(--surface))]';

export default function Reader({
  bookId,
  bookTitle,
  index,
  total,
  title,
  content,
  prev,
  next,
  onProgress
}: ReaderProps) {
  const router = useRouter();

  const [fontSize, setFontSize] = useState(FONT_DEFAULT);
  const [themeId, setThemeId] = useState<string>(DEFAULT_THEME.id);
  const [notice, setNotice] = useState<string | null>(null);

  /** 已上报过的 `章节:percent`，保证同一章同一进度只发一次（含 React 严格模式重复执行） */
  const reportedRef = useRef<Set<string>>(new Set());
  /** 回调放 ref，避免父组件传内联函数时反复重建上报逻辑 */
  const onProgressRef = useRef<ReaderProps['onProgress']>(onProgress);

  useEffect(() => {
    onProgressRef.current = onProgress;
  }, [onProgress]);

  /* 恢复本地偏好：只在客户端执行，避免 SSR/CSR 结构不一致 */
  useEffect(() => {
    const storedFont = readStoredString(FONT_STORAGE_KEY);
    if (storedFont !== null) setFontSize(parseFontSize(storedFont));

    const storedTheme = readStoredString(THEME_STORAGE_KEY);
    if (storedTheme !== null) setThemeId(getTheme(storedTheme).id);
  }, []);

  /* 主题落到 documentElement 上（data-reading / data-theme） */
  useEffect(() => {
    applyTheme(document.documentElement, getTheme(themeId));
  }, [themeId]);

  /* 提示条自动消失 */
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), NOTICE_TIMEOUT);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const report = useCallback(
    async (percent: number): Promise<void> => {
      const key = `${bookId}:${index}:${percent}`;
      if (reportedRef.current.has(key)) return;
      reportedRef.current.add(key);

      const result = await postProgress({ bookId, chapterIdx: index, percent });
      if (!result) return;

      onProgressRef.current?.(result);

      const text = describeProgress(result);
      if (text) setNotice(text);
    },
    [bookId, index]
  );

  /* 进入章节：记 5% */
  useEffect(() => {
    void report(ENTER_PERCENT);
  }, [report]);

  /* 滚动到 92%：记 95%，同一章只上报一次 */
  useEffect(() => {
    const handleScroll = (): void => {
      const doc = document.documentElement;
      const viewportBottom = window.scrollY + window.innerHeight;
      const ratio = doc.scrollHeight > 0 ? viewportBottom / doc.scrollHeight : 1;
      if (ratio >= READ_THRESHOLD) void report(READ_PERCENT);
    };

    // 内容不足一屏时打开即视为读完
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [report]);

  const prevHref = prev === null ? null : `/read/${bookId}/${prev}`;
  const nextHref = next === null ? null : `/read/${bookId}/${next}`;

  /* 键盘 ← → 翻章 */
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;

      const target = event.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName.toLowerCase();
        if (target.isContentEditable || tag === 'input' || tag === 'textarea' || tag === 'select') {
          return;
        }
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        if (prevHref) router.push(prevHref);
        else setNotice('已经是第一回了');
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        if (nextHref) router.push(nextHref);
        else setNotice('已经是最后一回了');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [prevHref, nextHref, router]);

  const paragraphs = useMemo(() => splitParagraphs(content), [content]);

  const changeFontSize = (delta: number): void => {
    const size = clampFontSize(fontSize + delta);
    setFontSize(size);
    writeStoredString(FONT_STORAGE_KEY, String(size));
  };

  const selectTheme = (theme: ReadingTheme): void => {
    setThemeId(theme.id);
    writeStoredString(THEME_STORAGE_KEY, theme.id);
  };

  return (
    <div className="relative">
      <ProgressBar />

      <article className="mx-auto max-w-3xl px-4 pb-24 pt-10 sm:px-6">
        <header className="border-b border-[rgb(var(--line))] pb-4">
          <p className="text-xs uppercase tracking-[0.2em] text-[rgb(var(--muted))]">{bookTitle}</p>
          <h1 className="mt-2 text-xl font-semibold leading-snug sm:text-2xl">{title}</h1>
          <p className="mt-1 text-xs text-[rgb(var(--muted))]">
            第 {index} 回 / 共 {total} 回
          </p>
        </header>

        <div
          role="group"
          aria-label="阅读设置"
          className="mt-5 flex flex-wrap items-center gap-3 text-sm"
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => changeFontSize(-FONT_STEP)}
              disabled={fontSize <= FONT_MIN}
              aria-label="缩小字号"
              className={ghostButton}
            >
              A-
            </button>
            <span className="min-w-[3.5em] text-center tabular-nums text-[rgb(var(--muted))]">
              {fontSize}px
            </span>
            <button
              type="button"
              onClick={() => changeFontSize(FONT_STEP)}
              disabled={fontSize >= FONT_MAX}
              aria-label="放大字号"
              className={ghostButton}
            >
              A+
            </button>
          </div>

          <div className="flex items-center gap-2">
            {readerThemes.map((theme) => {
              const active = theme.id === themeId;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => selectTheme(theme)}
                  aria-pressed={active}
                  className={`${ghostButton} ${active ? 'bg-[rgb(var(--surface))] font-medium' : ''}`}
                >
                  {theme.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="prose-cn mt-8 font-serif" style={{ fontSize: `${fontSize}px` }}>
          {paragraphs.map((paragraph, position) => (
            <p key={`${index}-${position}`}>{paragraph}</p>
          ))}
        </div>

        <nav
          aria-label="章节导航"
          className="mt-10 flex items-center justify-between gap-3 border-t border-[rgb(var(--line))] pt-5 text-sm"
        >
          {prevHref ? (
            <Link href={prevHref} className={navLink} rel="prev">
              ← 上一回
            </Link>
          ) : (
            <span aria-disabled="true" className={`${navLink} opacity-50`}>
              ← 已是第一回
            </span>
          )}

          <span className="hidden text-xs text-[rgb(var(--muted))] sm:inline">← → 也可翻章</span>

          {nextHref ? (
            <Link href={nextHref} className={navLink} rel="next">
              下一回 →
            </Link>
          ) : (
            <span aria-disabled="true" className={`${navLink} opacity-50`}>
              已是最后一回 →
            </span>
          )}
        </nav>

        <div role="status" aria-live="polite" className="mt-4 min-h-[1.25rem] text-sm">
          {notice ? (
            <span className="rounded-md bg-[rgb(var(--surface))] px-3 py-1.5 text-[rgb(var(--ink))]">
              {notice}
            </span>
          ) : null}
        </div>
      </article>
    </div>
  );
}
