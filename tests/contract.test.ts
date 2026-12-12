/**
 * 契约文档一致性测试（防文档与实现漂移）
 *
 * 为什么需要它：docs/API.md 是前后端唯一事实来源，但它只是 Markdown。
 * 一旦有人新增/改名路由却忘了同步文档（或反之），线上就会出现「文档有、实现无」的 404。
 * 这里把 v1 路由清单与错误码表钉死在测试里，改路由必须先改文档再改清单。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const DOC_PATH = path.join(process.cwd(), 'docs/API.md');

/** v1 已实现路由（唯一允许出现在「已实现」段落的路径） */
const EXPECTED_V1_PATHS = [
  '/api/v1/achievements',
  '/api/v1/books',
  '/api/v1/books/:id',
  '/api/v1/books/:id/chapters/:index',
  '/api/v1/books/:id/verify',
  '/api/v1/games',
  '/api/v1/health',
  '/api/v1/points',
  '/api/v1/progress',
  '/api/v1/scores'
];

/** 「未来接口（未实现，占位）」段落的允许清单——只允许这 4 个，且不得混入实现 */
const ALLOWED_FUTURE_PATHS = [
  '/api/v1/auth/login',
  '/api/v1/bookmarks',
  '/api/v1/comments',
  '/api/v1/leaderboard'
];

/** 错误码表 6 个 code */
const EXPECTED_ERROR_CODES = [
  'validation_error',
  'no_reader',
  'not_found',
  'bad_index',
  'unknown_game',
  'internal_error'
];

const FUTURE_HEADING = '## 未来接口';

function readDoc(): string {
  expect(fs.existsSync(DOC_PATH), `契约文档缺失：${DOC_PATH}（需先合并 docs/contracts 分支）`).toBe(true);
  const text = fs.readFileSync(DOC_PATH, 'utf8');
  expect(text.length).toBeGreaterThan(0);
  return text;
}

/** 截掉「未来接口」段落，得到「已实现」段落 */
function implementedPart(doc: string): string {
  const idx = doc.indexOf(FUTURE_HEADING);
  return idx >= 0 ? doc.slice(0, idx) : doc;
}

function futurePart(doc: string): string {
  const idx = doc.indexOf(FUTURE_HEADING);
  return idx >= 0 ? doc.slice(idx) : '';
}

/** 抽取 /api/v1/... 路径，去掉末尾标点，过滤裸 base 路径 */
function extractPaths(text: string): string[] {
  const found = new Set<string>();
  for (const m of text.matchAll(/\/api\/v1(?:\/[A-Za-z0-9_\-.:]+)*/g)) {
    const cleaned = m[0].replace(/[`"'）)，。、;；:：.]+$/u, '');
    if (cleaned !== '/api/v1') found.add(cleaned);
  }
  return [...found].sort();
}

describe('API 契约：路由清单', () => {
  it('已实现段落的 /api/v1 路径与预期清单完全一致（10 条）', () => {
    const paths = extractPaths(implementedPart(readDoc()));
    expect(paths).toEqual([...EXPECTED_V1_PATHS].sort());
    expect(paths).toHaveLength(10);
  });

  it('「未来接口」段落只包含 4 个已知占位路径', () => {
    const doc = readDoc();
    expect(doc).toContain(FUTURE_HEADING);
    expect(extractPaths(futurePart(doc))).toEqual([...ALLOWED_FUTURE_PATHS].sort());
  });

  it('文档中出现的任何 /api/v1 路径都在白名单内（实现 ∪ 未来占位）', () => {
    const all = extractPaths(readDoc());
    const whitelist = new Set([...EXPECTED_V1_PATHS, ...ALLOWED_FUTURE_PATHS]);
    const unknown = all.filter((p) => !whitelist.has(p));
    expect(unknown, `文档出现未登记路径：${unknown.join(', ')}`).toEqual([]);
  });

  it('每个已实现路径都以 HTTP 方法标注出现', () => {
    const doc = implementedPart(readDoc());
    for (const p of EXPECTED_V1_PATHS) {
      const hasMethod = new RegExp(`(GET|POST|PUT|PATCH|DELETE)\\s+${p.replace(/[/:]/g, (c) => (c === '/' ? '\\/' : ':'))}(?![\\w/:-])`).test(
        doc
      );
      expect(hasMethod, `路径 ${p} 缺少 HTTP 方法标注`).toBe(true);
    }
  });
});

describe('API 契约：错误码', () => {
  it('错误码表包含全部 6 个 code', () => {
    const doc = readDoc();
    for (const code of EXPECTED_ERROR_CODES) {
      expect(doc.includes(`\`${code}\``), `错误码 ${code} 未在文档中登记`).toBe(true);
    }
  });

  it('错误码表没有新增未登记的 code', () => {
    const doc = readDoc();
    const table = doc.split('\n').filter((line) => /^\|\s*`[a-z_]+`\s*\|\s*\d{3}\s*\|/.test(line.trim()));
    expect(table.length).toBe(EXPECTED_ERROR_CODES.length);

    for (const line of table) {
      const code = /^\|\s*`([a-z_]+)`/.exec(line.trim())?.[1] ?? '';
      expect(EXPECTED_ERROR_CODES).toContain(code);
    }
  });
});

describe('API 契约：响应包装与身份约定', () => {
  it('文档约定 ok/data 与 ok:false + error{code,message,details} 包装', () => {
    const doc = readDoc();
    expect(doc).toContain('"ok": true');
    expect(doc).toContain('"ok": false');
    expect(doc).toContain('"code"');
    expect(doc).toContain('"message"');
    expect(doc).toContain('"details"');
  });

  it('文档约定 x-reader-id 请求头与校验正则', () => {
    const doc = readDoc();
    expect(doc).toContain('x-reader-id');
    expect(doc).toMatch(/\[a-z0-9-\]\{8,64\}/i);
  });

  it('需要身份的接口都标注了 x-reader-id（缺口已全部修复）', () => {
    const doc = readDoc();
    const identityEndpoints = [
      'GET /api/v1/progress',
      'POST /api/v1/progress',
      'POST /api/v1/scores',
      'GET /api/v1/points'
    ];

    const missing: string[] = [];
    for (const fragment of identityEndpoints) {
      const idx = doc.indexOf(fragment);
      expect(idx, `未找到接口段落 ${fragment}`).toBeGreaterThan(-1);
      // 取本节内容：到下一个二级标题为止
      const rest = doc.slice(idx + fragment.length);
      const end = rest.indexOf('\n## ');
      const section = end >= 0 ? rest.slice(0, end) : rest;
      if (!section.includes('x-reader-id')) missing.push(fragment);
    }

    // 历史缺口：POST /api/v1/progress 曾漏写身份要求，已在 docs/contracts 修复。
    // 棘轮机制保留：若将来新增接口漏写，此断言会变红。
    expect(missing, `身份接口缺少 x-reader-id 声明：${missing.join(', ')}`).toEqual([]);
  });
});

describe('API 契约：积分规则', () => {
  it('积分幂等键在文档中写明（chapter.read 每章每天一次 / game.complete）', () => {
    const doc = readDoc();
    expect(doc).toContain('chapter.read');
    expect(doc).toContain('game.complete');
    expect(doc).toMatch(/yyyy-mm-dd/i);
  });

  it('余额语义写死为 SUM(delta)', () => {
    const doc = readDoc();
    expect(doc.replace(/\s+/g, '')).toContain('SUM(delta)');
  });

  it('读章 +5 与游戏积分公式在文档中可见', () => {
    const doc = readDoc();
    expect(doc).toContain('+5');
    expect(doc).toMatch(/basePoints/);
  });
});
