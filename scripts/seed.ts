/**
 * 内容导入：把 content/books/*.json 写入 SQLite
 *
 * 幂等：按 book_id 先删后插，可重复执行。
 * 完整性：导入前校验章节数、字数与 meta 中声明一致，不一致直接失败。
 *
 * 用法：npm run db:seed
 */
import fs from 'node:fs';
import path from 'node:path';
import type { BookFile } from '../src/modules/reading/types';
import { exec, queryOne, transaction } from '../src/lib/db/index.js';
import { record as audit } from '../src/lib/audit';

const CONTENT_DIR = path.join(process.cwd(), 'content/books');

function loadBooks(): BookFile[] {
  if (!fs.existsSync(CONTENT_DIR)) {
    console.error(`[seed] 内容目录不存在: ${CONTENT_DIR}`);
    process.exit(1);
  }
  return fs
    .readdirSync(CONTENT_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, f), 'utf8')) as BookFile);
}

function main() {
  const books = loadBooks();
  let totalChapters = 0;

  for (const book of books) {
    // ---- 完整性校验 ----
    if (book.chapters.length !== book.source.chapterCount) {
      throw new Error(
        `[seed] ${book.id} 章节数不一致：实际 ${book.chapters.length}，声明 ${book.source.chapterCount}`
      );
    }
    const gaps = book.chapters.filter((c, i) => c.index !== i + 1);
    if (gaps.length) {
      throw new Error(`[seed] ${book.id} 章节序号不连续，首个异常: ${JSON.stringify(gaps[0])}`);
    }
    const chars = book.chapters.reduce((n, c) => n + c.content.length, 0);
    if (Math.abs(chars - book.source.charCount) > 50) {
      throw new Error(`[seed] ${book.id} 字数偏差过大：实际 ${chars}，声明 ${book.source.charCount}`);
    }

    transaction(() => {
      exec('DELETE FROM chapters WHERE book_id = ?', [book.id]);
      exec('DELETE FROM books WHERE id = ?', [book.id]);
      exec(
        `INSERT INTO books(id, title, author, dynasty, description, source_json, chapter_count, char_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          book.id,
          book.title,
          book.author,
          book.dynasty,
          book.description,
          JSON.stringify(book.source),
          book.chapters.length,
          chars
        ]
      );
      for (const ch of book.chapters) {
        exec(
          `INSERT INTO chapters(book_id, idx, title, content, char_count) VALUES (?, ?, ?, ?, ?)`,
          [book.id, ch.index, ch.title, ch.content, ch.content.length]
        );
      }
    });

    totalChapters += book.chapters.length;
    console.log(`[seed] 已导入 ${book.title}：${book.chapters.length} 回 / ${chars.toLocaleString()} 字`);
  }

  audit({
    action: 'content.import',
    actor: 'system:seed',
    targetType: 'books',
    result: 'ok',
    detail: {
      books: books.map((b) => ({ id: b.id, chapters: b.chapters.length, chars: b.source.charCount })),
      totalChapters
    }
  });

  const count = queryOne<{ n: number }>('SELECT COUNT(*) AS n FROM books');
  console.log(`[seed] 完成，共 ${count?.n ?? 0} 本书 / ${totalChapters} 章`);
}

main();
