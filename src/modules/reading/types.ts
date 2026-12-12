/**
 * 阅读模块：类型定义
 *
 * 内容源适配器（ContentSourceAdapter）的设计目的：
 * 未来接入新的内容来源（其他公版库、授权内容、RSS），只需实现这个接口并在
 * src/modules/reading/sources/index.ts 注册，不改动页面与 API。
 */

export interface Chapter {
  index: number;
  title: string;
  content: string;
}

export interface BookSource {
  /** public_domain | licensed | open_license | preview */
  type: 'public_domain' | 'licensed' | 'open_license' | 'preview';
  origin: string;
  note: string;
  license: string;
  licenseNote: string;
  retrievedAt: string;
  chapterCount: number;
  charCount: number;
  checksumSha256: string;
}

export interface BookFile {
  id: string;
  title: string;
  author: string;
  dynasty: string;
  description: string;
  source: BookSource;
  chapters: Chapter[];
}

/** 书架上展示的书目（不含正文） */
export interface BookSummary {
  id: string;
  title: string;
  author: string;
  dynasty: string;
  description: string;
  chapterCount: number;
  charCount: number;
  source: BookSource;
}

export interface ChapterSummary {
  index: number;
  title: string;
  charCount: number;
}

/** 内容源适配器：一个来源负责把自己的内容变成 BookFile[] */
export interface ContentSourceAdapter {
  id: string;
  label: string;
  /** 列出该来源提供的书目 */
  list(): Promise<BookSummary[]>;
  /** 取一本书的完整内容（含章节） */
  load(bookId: string): Promise<BookFile | null>;
}
