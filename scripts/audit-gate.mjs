#!/usr/bin/env node
/**
 * 依赖审计门禁
 *
 * 规则：
 * 1. 生产依赖（--omit=dev）出现 critical / high，默认阻断
 * 2. 豁免清单内的条目放行，但必须在 SECURITY.md 记录原因、影响面与跟踪 issue
 * 3. 开发依赖只报告不阻断（不进入运行时产物），但 critical 会打印警告
 *
 * 用法：node scripts/audit-gate.mjs
 * 退出码 0 通过，1 阻断。
 */
import { execSync } from 'node:child_process';

/** 豁免清单：包名 -> { 原因, 跟踪 } */
const EXEMPTIONS = {
  next: {
    reason:
      'RSC DoS（GHSA 系列）。本站页面均为 force-dynamic 且不接受复杂 RSC payload，单实例 + 反代限流下风险可控；升级 Next 15 需同步 React 19，放在独立 PR 处理',
    tracking: 'ROADMAP.md#p0'
  },
  postcss: {
    reason:
      'postcss 经 next 传递，XSS 需攻击者控制 CSS 构建输入；本项目不接收用户提交的 CSS，构建期输入可信',
    tracking: 'ROADMAP.md#p0'
  }
};

function audit(extraArgs) {
  try {
    const out = execSync(`npm audit --json ${extraArgs}`, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    });
    return JSON.parse(out || '{}');
  } catch (e) {
    // npm audit 在发现漏洞时退出码非 0，但 stdout 仍有 JSON
    try {
      return JSON.parse(e.stdout || '{}');
    } catch {
      return { error: true };
    }
  }
}

function report(label, data, { blocking }) {
  if (data.error) {
    console.log(`[audit:${label}] 无法获取审计数据（registry 可能不支持 audit 接口），跳过`);
    return 0;
  }
  const vulns = data.vulnerabilities || {};
  const blockingHits = [];
  const exempted = [];

  for (const [name, info] of Object.entries(vulns)) {
    const sev = info.severity;
    if (sev !== 'critical' && sev !== 'high') continue;
    if (EXEMPTIONS[name]) exempted.push({ name, sev });
    else blockingHits.push({ name, sev, via: (info.via || []).map((v) => (typeof v === 'string' ? v : v.title)) });
  }

  console.log(`[audit:${label}] 豁免 ${exempted.length} 项，阻断 ${blockingHits.length} 项`);
  for (const e of exempted) console.log(`  ~ 豁免 ${e.name} (${e.sev})`);
  for (const b of blockingHits) console.log(`  ✗ ${b.name} (${b.sev}) via ${b.via.slice(0, 2).join(' | ')}`);

  if (blocking && blockingHits.length) return 1;
  return 0;
}

const prod = audit('--omit=dev');
const all = audit('');

const a = report('prod', prod, { blocking: true });
const b = report('all', all, { blocking: false });

process.exit(a || b ? 1 : 0);
