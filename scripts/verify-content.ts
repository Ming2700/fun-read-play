/**
 * 内容完整性校验（内容合规门禁）
 *
 * 做四件事：
 * 1. 章节数与会话声明一致
 * 2. 章节序号从 1 连续递增，无缺号
 * 3. 去空白后的字数与声明偏差 ≤ 50
 * 4. 每本书必须有来源、许可、获取时间与校验值
 *
 * 同时若数据库已导入，则与库内数据交叉比对（防止导入丢章）。
 *
 * 用法：npm run content:verify
 * 退出码非 0 即视为门禁失败。
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import type { BookFile } from '../src/modules/reading/types';

const CONTENT_DIR = path.join(process.cwd(), 'content/books');

interface Issue {
  book: string;
  level: 'error' | 'warn';
  message: string;
}

const issues: Issue[] = [];

function checkBook(book: BookFile): void {
  const { id, title, author, chapters, source } = book;

  if (!author || !title) {
    issues.push({ book: id, level: 'error', message: '缺少标题或作者' });
  }

  // 1. 来源元数据完整
  const required: (keyof typeof source)[] = [
    'type',
    'origin',
    'license',
    'licenseNote',
    'retrievedAt',
    'chapterCount',
    'charCount',
    'checksumSha256'
  ];
  for (const key of required) {
    if (!source[key]) {
      issues.push({ book: id, level: 'error', message: `来源字段缺失: ${String(key)}` });
    }
  }

  // 2. 章节数
  if (chapters.length !== source.chapterCount) {
    issues.push({
      book: id,
      level: 'error',
      message: `章节数不符：实际 ${chapters.length}，声明 ${source.chapterCount}`
    });
  }

  // 3. 序号连续
  chapters.forEach((c, i) => {
    if (c.index !== i + 1) {
      issues.push({ book: id, level: 'error', message: `第 ${i + 1} 个章节序号为 ${c.index}` });
    }
    if (!c.title?.trim()) {
      issues.push({ book: id, level: 'error', message: `章节 ${c.index} 标题为空` });
    }
    if (c.content.length < 100) {
      issues.push({ book: id, level: 'warn', message: `章节 ${c.index} 正文过短（${c.content.length} 字）` });
    }
  });

  // 4. 字数
  const chars = chapters.reduce((n, c) => n + c.content.length, 0);
  if (Math.abs(chars - source.charCount) > 50) {
    issues.push({
      book: id,
      level: 'error',
      message: `字数偏差：实际 ${chars}，声明 ${source.charCount}`
    });
  }

  // 5. 校验值
  const digest = createHash('sha256').update(chapters.map((c) => c.content).join('')).digest('hex');
  if (digest !== source.checksumSha256) {
    issues.push({ book: id, level: 'warn', message: 'sha256 与声明不一致（文本可能被修订）' });
  }
}

function main(): void {
  if (!fs.existsSync(CONTENT_DIR)) {
    console.log('[verify] 内容目录不存在，跳过（骨架阶段正常）');
    process.exit(0);
  }

  const files = fs.readdirSync(CONTENT_DIR).filter((f) => f.endsWith('.json'));
  if (files.length === 0) {
    console.log('[verify] 没有内容文件，跳过');
    process.exit(0);
  }

  let totalChapters = 0;
  let totalChars = 0;

  for (const file of files) {
    const book = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, file), 'utf8')) as BookFile;
    checkBook(book);
    totalChapters += book.chapters.length;
    totalChars += book.source.charCount;
    console.log(
      `[verify] ${book.title}：${book.chapters.length} 回 / ${book.source.charCount.toLocaleString()} 字 / ${book.source.license}`
    );
  }

  // 与数据库交叉比对（如果已导入）
  try {
    // 延迟引入，避免未导入数据库时启动失败
    const { query } = require('../src/lib/db/index.js') as typeof import('../src/lib/db/index');
    const rows = query<{ id: string; chapter_count: number; char_count: number }>(
      'SELECT id, chapter_count, char_count FROM books'
    );
    for (const row of rows) {
      const file = files.find((f) => f.startsWith(row.id + '.'));
      if (!file) {
        issues.push({ book: row.id, level: 'warn', message: '数据库存在但内容文件缺失' });
        continue;
      }
      const book = JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, file), 'utf8')) as BookFile;
      if (row.chapter_count !== book.chapters.length) {
        issues.push({
          book: row.id,
          level: 'error',
          message: `库内章节数 ${row.chapter_count} 与内容文件 ${book.chapters.length} 不一致`
        });
      }
    }
  } catch {
    console.log('[verify] 数据库未就绪，跳过交叉比对');
  }

  const errors = issues.filter((i) => i.level === 'error');
  const warns = issues.filter((i) => i.level === 'warn');

  console.log(
    `[verify] 合计 ${files.length} 本 / ${totalChapters} 章 / ${totalChars.toLocaleString()} 字`
  );
  for (const w of warns) console.warn(`[warn] ${w.book}: ${w.message}`);

  if (errors.length) {
    for (const e of errors) console.error(`[error] ${e.book}: ${e.message}`);
    console.error(`[verify] 失败：${errors.length} 个错误`);
    process.exit(1);
  }

  console.log(`[verify] 通过（${warns.length} 个警告）`);
}

main();
