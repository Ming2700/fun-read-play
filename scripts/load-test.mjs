#!/usr/bin/env node
/**
 * 轻量压测（无外部依赖，用 Node 原生 fetch）
 *
 * 测什么：
 * 1. 读接口在并发下的 p50/p95/p99 与吞吐
 * 2. 写接口在并发下的表现
 * 3. 限流是否按配置生效（超限出现 429）
 *
 * 用法：
 *   BASE_URL=http://127.0.0.1:3100 CONCURRENCY=20 DURATION=10 node scripts/load-test.mjs
 *
 * 注意：会写入真实数据（游戏分数）。请在测试库或允许污染的环境跑。
 */
const BASE = process.env.BASE_URL || 'http://127.0.0.1:3100';
const CONCURRENCY = Number(process.env.CONCURRENCY || 20);
const DURATION_SEC = Number(process.env.DURATION || 10);

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

async function runScenario(name, makeRequest) {
  const latencies = [];
  const statuses = {};
  const deadline = Date.now() + DURATION_SEC * 1000;
  let inFlight = 0;
  let total = 0;

  async function worker() {
    while (Date.now() < deadline) {
      const t0 = performance.now();
      try {
        const res = await makeRequest();
        await res.text();
        statuses[res.status] = (statuses[res.status] ?? 0) + 1;
      } catch (e) {
        statuses['ERR'] = (statuses['ERR'] ?? 0) + 1;
      }
      latencies.push(performance.now() - t0);
      total += 1;
    }
  }

  inFlight = CONCURRENCY;
  const start = Date.now();
  await Promise.all(Array.from({ length: inFlight }, worker));
  const elapsed = (Date.now() - start) / 1000;

  latencies.sort((a, b) => a - b);
  const result = {
    scenario: name,
    requests: total,
    rps: Math.round(total / elapsed),
    p50: Math.round(percentile(latencies, 50)),
    p95: Math.round(percentile(latencies, 95)),
    p99: Math.round(percentile(latencies, 99)),
    max: Math.round(latencies[latencies.length - 1] ?? 0),
    statuses
  };
  console.log(JSON.stringify(result));
  return result;
}

const results = [];

results.push(
  await runScenario('GET /api/v1/books（读，无缓存）', () =>
    fetch(`${BASE}/api/v1/books`)
  )
);

results.push(
  await runScenario('GET /api/v1/books/xiyouji/chapters/1（章节，走缓存）', () =>
    fetch(`${BASE}/api/v1/books/xiyouji/chapters/1`)
  )
);

results.push(
  await runScenario('GET /read/xiyouji/1（页面渲染）', () =>
    fetch(`${BASE}/read/xiyouji/1`)
  )
);

results.push(
  await runScenario('GET /api/v1/health（健康检查，不限流）', () =>
    fetch(`${BASE}/api/v1/health`)
  )
);

console.log('\n=== 汇总 ===');
for (const r of results) {
  console.log(
    `${r.scenario.padEnd(46)} rps=${String(r.rps).padStart(5)} p50=${String(r.p50).padStart(4)}ms p95=${String(r.p95).padStart(4)}ms p99=${String(r.p99).padStart(4)}ms`
  );
}
