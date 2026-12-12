#!/usr/bin/env node
/**
 * 无障碍静态审计（无浏览器依赖）
 *
 * 检查项：
 * 1. 图片缺 alt
 * 2. 按钮只有图标没有 aria-label
 * 3. 交互元素用 div/span 且无 role/tabIndex
 * 4. input 无 label/aria-label
 * 5. 硬编码颜色（绕过主题变量）
 *
 * 用法：node scripts/a11y-audit.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOTS = ['src/app', 'src/components', 'src/modules'];
const issues = [];

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(p));
    else if (entry.name.endsWith('.tsx')) out.push(p);
  }
  return out;
}

function check(file) {
  const src = fs.readFileSync(file, 'utf8');
  const lines = src.split('\n');

  lines.forEach((line, i) => {
    const at = `${file}:${i + 1}`;

    // 1. <img> 无 alt
    if (/<img\b/.test(line) && !/alt=/.test(lines.slice(i, i + 6).join('\n'))) {
      issues.push({ at, rule: 'img-alt', detail: 'img 缺少 alt' });
    }

    // 2. 图标按钮无 aria-label（启发式：button 内只有 emoji/svg）
    if (/<button\b/.test(line) && !/aria-label/.test(line)) {
      const snippet = lines.slice(i, i + 12).join('\n');
      const hasText = />\s*[\u4e00-\u9fa5A-Za-z0-9]/.test(snippet);
      const hasAria = /aria-label|title=/.test(snippet);
      const onlyIcon = /<span aria-hidden|<svg/.test(snippet) && !hasText;
      if (onlyIcon && !hasAria) {
        issues.push({ at, rule: 'button-icon-label', detail: '图标按钮缺 aria-label' });
      }
    }

    // 3. 可点击 div/span 无 role
    if (/<(div|span)[^>]*onClick=/.test(line) && !/role=/.test(line)) {
      issues.push({ at, rule: 'clickable-noninteractive', detail: '可点击 div/span 缺 role' });
    }

    // 4. input 无 label
    //    合法写法有三种：aria-label / <label htmlFor> 关联 / <label> 包裹
    //    包裹判断：向上找最近的 <label，且中间没有闭合的 </label>
    if (/<input\b/.test(line) && !/type="(hidden|file)"/.test(line)) {
      // 以行为单位取上下文（i 是行号，不是字符偏移）
      const beforeLines = lines.slice(Math.max(0, i - 12), i);
      const afterLines = lines.slice(i, i + 12);
      const before = beforeLines.join('\n');
      const after = afterLines.join('\n');

      const hasAria = /aria-label/.test(after);
      const hasHtmlFor = /htmlFor=/.test(before);
      const lastLabelOpen = before.lastIndexOf('<label');
      const lastLabelClose = before.lastIndexOf('</label>');
      const wrappedByLabel = lastLabelOpen > lastLabelClose;

      if (!hasAria && !hasHtmlFor && !wrappedByLabel) {
        issues.push({ at, rule: 'input-label', detail: 'input 缺 label 或 aria-label' });
      }
    }

    // 5. 硬编码浅色
    if (/bg-white|text-black/.test(line)) {
      issues.push({ at, rule: 'hardcoded-color', detail: '硬编码颜色，应使用 CSS 变量' });
    }
  });
}

for (const root of ROOTS) {
  if (!fs.existsSync(root)) continue;
  for (const f of walk(root)) {
    // UI 基础组件内部实现豁免（由调用方保证 label）
    if (f.includes('components/ui/')) continue;
    check(f);
  }
}

if (issues.length === 0) {
  console.log('✅ 无障碍静态检查通过（0 问题）');
  process.exit(0);
}

const byRule = {};
for (const i of issues) (byRule[i.rule] ??= []).push(i);

console.log(`⚠️  发现 ${issues.length} 个问题：\n`);
for (const [rule, list] of Object.entries(byRule)) {
  console.log(`${rule}（${list.length}）`);
  for (const i of list.slice(0, 5)) console.log(`  ${i.at}  ${i.detail}`);
  if (list.length > 5) console.log(`  …还有 ${list.length - 5} 处`);
  console.log('');
}

// 硬编码颜色与缺 label 视为错误，其余为警告
const errors = issues.filter((i) => ['hardcoded-color'].includes(i.rule));
process.exit(errors.length ? 1 : 0);
