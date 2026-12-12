#!/usr/bin/env node
/**
 * 性能基线测量
 *
 * 测什么：
 * 1. 构建产物体积（.next/static 总计 + 最大 5 个 chunk）
 * 2. 首屏共享 JS（从 .next/build-manifest 推算）
 * 3. 若服务在跑：关键接口与页面的响应耗时（5 次取中位数）
 *
 * 用法：
 *   npm run build && node scripts/perf-baseline.mjs
 *   BASE_URL=http://127.0.0.1:3000 node scripts/perf-baseline.mjs   # 同时测接口
 *
 * 输出：stdout 表格 + JSON 摘要，可直接贴进 docs/PERF_BASELINE.md
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const NEXT_DIR = path.join(process.cwd(), '.next');
const BASE_URL = process.env.BASE_URL || '';

function dirSize(dir) {
  let total = 0;
  const files = [];
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, entry.name);
      if (entry.isDirectory()) walk(p);
      else {
        const s = fs.statSync(p).size;
        total += s;
        files.push({ path: p.replace(process.cwd() + '/', ''), size: s });
      }
    }
  };
  walk(dir);
  return { total, files };
}

const kb = (n) => (n / 1024).toFixed(1) + ' KB';
const mb = (n) => (n / 1024 / 1024).toFixed(2) + ' MB';

function measureBuild() {
  if (!fs.existsSync(NEXT_DIR)) {
    console.error('[perf] 未找到 .next，请先 npm run build');
    process.exit(1);
  }
  const staticDir = path.join(NEXT_DIR, 'static');
  const { total, files } = dirSize(staticDir);
  const top = files.sort((a, b) => b.size - a.size).slice(0, 5);

  const jsFiles = files.filter((f) => f.path.endsWith('.js'));
  const jsTotal = jsFiles.reduce((n, f) => n + f.size, 0);

  return { staticTotal: total, jsTotal, jsCount: jsFiles.length, top };
}

async function timeRequest(url, runs = 5) {
  const times = [];
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    try {
      const res = await fetch(url);
      await res.text();
      times.push(performance.now() - t0);
    } catch {
      return null;
    }
  }
  times.sort((a, b) => a - b);
  return {
    median: Math.round(times[Math.floor(times.length / 2)]),
    min: Math.round(times[0]),
    max: Math.round(times[times.length - 1])
  };
}

async function measureEndpoints() {
  if (!BASE_URL) return null;
  const targets = [
    ['GET /api/v1/health', `${BASE_URL}/api/v1/health`],
    ['GET /api/v1/books', `${BASE_URL}/api/v1/books`],
    ['GET /read/xiyouji', `${BASE_URL}/read/xiyouji`],
    ['GET /read/xiyouji/1', `${BASE_URL}/read/xiyouji/1`],
    ['GET /', `${BASE_URL}/`]
  ];
  const out = [];
  for (const [label, url] of targets) {
    const r = await timeRequest(url);
    out.push({ label, ...(r ?? { median: null, min: null, max: null }) });
  }
  return out;
}

const build = measureBuild();
const endpoints = await measureEndpoints();

console.log('\n=== 构建产物 ===');
console.log(`.next/static 总计   ${mb(build.staticTotal)}`);
console.log(`JS 文件合计         ${kb(build.jsTotal)}（${build.jsCount} 个）`);
console.log('最大的 5 个文件：');
for (const f of build.top) console.log(`  ${kb(f.size).padStart(10)}  ${f.path}`);

if (endpoints) {
  console.log('\n=== 接口/页面耗时（5 次中位数）===');
  for (const e of endpoints) {
    const v = e.median === null ? '失败' : `${e.median}ms（${e.min}–${e.max}）`;
    console.log(`  ${e.label.padEnd(28)} ${v}`);
  }
} else {
  console.log('\n（未设置 BASE_URL，跳过接口耗时）');
}

const summary = {
  measuredAt: new Date().toISOString(),
  commit: execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim(),
  build: { staticTotalBytes: build.staticTotal, jsTotalBytes: build.jsTotal, jsCount: build.jsCount },
  endpoints
};
console.log('\n=== JSON ===');
console.log(JSON.stringify(summary, null, 2));
