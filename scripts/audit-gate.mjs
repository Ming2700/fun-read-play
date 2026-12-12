#!/usr/bin/env node
/**
 * 依赖审计门禁（fail-closed）
 *
 * 规则：
 * 1. 生产依赖出现 critical / high → 阻断（默认）
 * 2. 无法取得审计数据（registry 不支持 / 网络故障）→ **默认阻断**，防止 registry 抖动导致全绿
 *    本地开发可加 `--allow-skip` 显式跳过（CI 不传，必然阻断）
 * 3. 豁免必须按 **具体 advisory ID** 精确登记，禁止按包名整体放行
 * 4. 开发依赖只报告不阻断（不进入运行时产物）
 *
 * 用法：
 *   node scripts/audit-gate.mjs              # CI 使用
 *   node scripts/audit-gate.mjs --allow-skip # 本地无 audit 能力的 registry
 */
import { execSync } from 'node:child_process';

const ALLOW_SKIP = process.argv.includes('--allow-skip');

/**
 * 豁免清单：每一条必须绑定具体 advisory，禁止 { package: 'xxx' } 这种整包豁免。
 * 字段：advisory（GHSA id）、package、reason、tracking
 */
const EXEMPTIONS = [
  // 当前为空：next 15.5.29 + postcss 8.5.23 后生产依赖漏洞已清零。
  // 若将来需要豁免，按下面格式登记，且 tracking 必须指向真实存在的文档锚点：
  // {
  //   advisory: 'GHSA-xxxx-xxxx-xxxx',
  //   package: 'some-pkg',
  //   reason: '具体说明为什么暂时不能升级',
  //   tracking: 'docs/ROADMAP.md#p0--技术债'
  // }
];

function runAudit(args) {
  try {
    const out = execSync(`npm audit --json ${args}`, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    });
    return { ok: true, data: JSON.parse(out || '{}') };
  } catch (e) {
    // npm audit 发现漏洞时退出码非 0，但 stdout 仍是合法 JSON
    try {
      const data = JSON.parse(e.stdout || '');
      if (data && typeof data === 'object' && ('vulnerabilities' in data || 'metadata' in data)) {
        return { ok: true, data };
      }
    } catch {
      /* fallthrough */
    }
    return { ok: false, error: (e.message || '').split('\n')[0] };
  }
}

function exemptFor(pkgName, advisories) {
  return EXEMPTIONS.find(
    (x) => x.package === pkgName && advisories.some((a) => a && a.includes(x.advisory))
  );
}

function report(label, result, { blocking }) {
  if (!result.ok) {
    const msg = `[audit:${label}] 无法获取审计数据：${result.error}`;
    if (blocking && !ALLOW_SKIP) {
      console.error(`${msg}\n  → 默认阻断（fail-closed）。本地可加 --allow-skip，CI 不允许。`);
      return 1;
    }
    console.warn(`${msg}\n  → 已通过 --allow-skip 跳过（仅限本地）`);
    return 0;
  }

  const vulns = result.data.vulnerabilities || {};
  const blockingHits = [];
  const exempted = [];

  for (const [name, info] of Object.entries(vulns)) {
    const sev = info.severity;
    if (sev !== 'critical' && sev !== 'high') continue;

    const advisories = (info.via || [])
      .filter((v) => typeof v === 'object' && v)
      .map((v) => String(v.url || ''));
    const hit = exemptFor(name, advisories);

    if (hit) exempted.push({ name, sev, advisory: hit.advisory, tracking: hit.tracking });
    else blockingHits.push({ name, sev, advisories });
  }

  console.log(`[audit:${label}] critical/high：豁免 ${exempted.length}，阻断 ${blockingHits.length}`);
  for (const e of exempted) console.log(`  ~ 豁免 ${e.name} ${e.advisory}（跟踪 ${e.tracking}）`);
  for (const b of blockingHits) {
    console.log(`  ✗ ${b.name}（${b.sev}）`);
    for (const a of b.advisories.slice(0, 3)) console.log(`      ${a}`);
  }

  return blocking && blockingHits.length ? 1 : 0;
}

const prod = runAudit('--omit=dev');
const all = runAudit('');

const code = report('prod', prod, { blocking: true }) | report('all', all, { blocking: false });

if (code !== 0) {
  console.error('\n[audit] 门禁未通过：生产依赖存在未登记的 critical/high 漏洞。');
  console.error('处理方式：升级依赖；确需豁免时在 scripts/audit-gate.mjs 的 EXEMPTIONS 里');
  console.error('按 advisory ID 精确登记，并在 SECURITY.md 记录原因与跟踪项。');
}

process.exit(code);
