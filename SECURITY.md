# 安全策略

## 报告问题

发现安全问题时，请通过仓库的 **Security → Report a vulnerability** 私下报告，不要直接开公开 issue。

## 我们关注的边界

| 类别 | 措施 |
|---|---|
| 输入校验 | 所有写接口用 zod 校验；SQL 全部参数化 |
| XSS | React 默认转义；不渲染用户提供的 HTML；CSP 限制 script-src 'self' |
| CSRF | 无 Cookie 鉴权（匿名 header 标识），写接口不接受跨站表单 |
| 越权 | 读者身份只用于自己的数据；查询强制带 reader_id 条件 |
| 依赖 | CI 执行 `npm audit --audit-level=high`，高危阻断合并 |
| 密钥 | 仅 `.env`，`.gitignore` 排除；CI 不注入生产密钥 |
| 限流 | 预留（见 docs/EXTENSIBILITY.md#限流），MVP 单实例部署靠反代层限制 |
| 隐私 | 匿名 ID 存 localStorage，不采集任何个人信息；无埋点上报第三方 |

## 已知限制（MVP）

- 私有免费仓库无法启用 GitHub 分支保护，改用 CI 检查 + 审查记录约束，见 `docs/ADR/004-branch-protection.md`
- 单实例 SQLite，未做多进程写入压力测试
- 无用户登录，读者身份可被伪造（仅影响自己的数据，无越权面）

## 依赖漏洞豁免（显式登记）

门禁脚本 `scripts/audit-gate.mjs`：生产依赖的 critical / high 默认阻断，豁免项必须在下列登记。

| 包 | 级别 | 原因 | 跟踪 |
|---|---|---|---|
| `next` | critical | RSC DoS。本站页面均 `force-dynamic`，不接受复杂 RSC payload；单实例 + 反代限流下降级。升级 Next 15 需同步 React 19，单独 PR 处理 | ROADMAP P0 |
| `postcss` | high | 经 next 传递；XSS 需攻击者控制构建期 CSS 输入，本项目构建输入可信 | ROADMAP P0 |

开发依赖（`vitest` / `tinypool` 等）的漏洞只报告不阻断：不进入运行时产物。

## 支持范围

只维护 `main` 分支的最新版本。
