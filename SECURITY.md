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

## 支持范围

只维护 `main` 分支的最新版本。
