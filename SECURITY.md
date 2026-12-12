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

## 已落地措施（v0.2.0）

| 类别 | 措施 | 位置 |
|---|---|---|
| 输入校验 | 所有写接口 zod schema；SQL 全参数化 | `lib/validation.ts` |
| XSS | React 默认转义；CSP `script-src 'self'`；不渲染用户 HTML | `next.config.mjs` |
| 安全头 | nosniff / X-Frame-Options / Referrer-Policy / Permissions-Policy | `next.config.mjs` |
| CSRF | 无 Cookie 鉴权（匿名 header 标识），写接口不接受跨站表单 | 设计层规避 |
| 错误信息 | 5xx 只回通用提示，堆栈仅进日志 | `lib/errors.ts` |
| 日志脱敏 | 敏感键名整值替换、手机号掩码、token 替换 | `lib/logger.ts` |
| 配置隔离 | 敏感键清单，错误与诊断只输出键名 | `lib/config.ts` |
| 审计 | 内容导入、登录失败、配置变更落 `audit_log` | `lib/audit.ts` |
| 依赖审计 | CI 跑 `audit-gate.mjs`，fail-closed，生产依赖 critical/high 阻断 | `scripts/audit-gate.mjs` |
| 分支保护 | main 必须 PR + CI 绿，禁 force push | ADR-004 |

## 权限点（预留）

当前无登录，所有人是匿名 `reader`。未来模型：

| 角色 | 权限点 |
|---|---|
| `reader` | 读内容、写自己的进度/分数 |
| `editor` | 导入内容、审核来源 |
| `admin` | flag 变更、审计查询、用户封禁 |

接入点：`users` 模块加 `role` 字段，`guard()` 增加 `requireRole()` 包装。

## 限流（预留）

MVP 未实现。接入点：

1. 反代层：nginx `limit_req_zone` 或 Caddy `rate_limit`
2. 应用层：`lib/rate-limit.ts`，单实例内存计数，多实例换 Redis
3. 建议阈值：匿名 60 req/min，写接口 20 req/min

错误码已预留 `rate_limited`（429）。

## Secret 扫描（待接入 CI）

计划：CI 增加 `gitleaks` 或 GitHub 原生 secret scanning（public 仓库自动开启）。
当前缓解：`.gitignore` 排除 `.env`，代码中不硬编码密钥。

## 支持范围

只维护 `main` 分支的最新版本。
