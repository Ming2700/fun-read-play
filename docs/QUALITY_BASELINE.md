# 质量基线

> 达不到基线的 PR 不合入。基线随阶段提升，只升不降。

## 1. 代码质量

| 项 | 基线 | 检查方式 |
|---|---|---|
| 类型 | TypeScript strict + `noUncheckedIndexedAccess`，0 错误 | `npm run typecheck` |
| Lint | 0 warning / 0 error | `npm run lint` |
| 格式化 | Prettier | `npm run format` |
| 单元测试 | 关键逻辑全覆盖，全绿 | `npm test` |
| E2E | 主链路（首页 → 游戏 → 阅读 → 积分）自动跑通，0 pageerror | `npm run test:e2e`（chromium，CI job `e2e`） |
| 构建 | `npm run build` 成功 | CI |
| 依赖 | 生产依赖 0 critical / 0 high | `audit-gate.mjs`（fail-closed） |
| 内容 | 章节数/序号/字数一致 | `content:verify` |

## 2. 安全

| 项 | 基线 |
|---|---|
| 输入校验 | 所有写接口 zod，禁止裸 `req.json()` 直用 |
| SQL | 全参数化，禁止字符串拼接 |
| XSS | 不渲染用户 HTML；CSP `script-src 'self'` |
| CSRF | 无 Cookie 鉴权（匿名 header），写接口不接受跨站表单 |
| 错误信息 | 5xx 不暴露堆栈/路径；4xx 才给可读信息 |
| 敏感数据 | 日志三层脱敏；配置错误只输出键名 |
| 密钥 | 不入库；`.env` 在 gitignore；CI 已接 gitleaks（PR 区间扫描，失败阻断） |
| 审计 | 内容导入、登录失败、配置变更落 `audit_log` |
| 权限 | 当前全匿名；Phase 2 引入 RBAC 后每个写接口必须校验 |

## 3. 性能

| 指标 | 基线 | 当前 |
|---|---|---|
| 首屏 JS（gzip） | < 150KB | 103KB |
| 首页 TTFB（本地） | < 200ms | 服务端直读 SQLite |
| 章节切换 | < 100ms | 单章 SELECT |
| 构建产物 | < 5MB | ~2.3MB |
| 慢请求告警 | > 500ms 记 warn | 已实现 |

Phase 1 要求把上述数字写成可复现的测量记录。

## 4. 可访问性（WCAG AA 基础）

| 项 | 基线 |
|---|---|
| 键盘可达 | 所有交互元素可 Tab 到达，有可见焦点环 |
| 语义化 | 用 `nav`/`main`/`article`/`button`，不用 `div` 模拟 |
| 对比度 | 正文 ≥ 4.5:1，大字号 ≥ 3:1 |
| 动效 | 尊重 `prefers-reduced-motion` |
| 图片 | 有 `alt`（装饰性用 `alt=""`） |
| 表单 | 有 `label` 或 `aria-label` |

## 5. 可观测性

| 项 | 基线 |
|---|---|
| 日志 | 结构化 JSON，含 ts/level/msg，关键路径带 requestId |
| 脱敏 | 键名命中敏感词整值替换；手机号掩码 |
| 错误码 | 统一在 `lib/errors.ts`，不自造 |
| 健康检查 | liveness 快、readiness 查库 |
| 慢请求 | > 500ms 记 warn |
| 审计 | 敏感操作落库 |

## 6. 隐私

| 项 | 基线 |
|---|---|
| 数据最小化 | 只收集匿名 ID，无手机号/邮箱（Phase 2 才引入） |
| 埋点 | 只上报行为名与最小上下文，不含个人信息 |
| 日志 | 不含请求体原文 |
| 第三方 | 无第三方脚本/CDN（全本地资源） |

## 7. 文档

| 项 | 基线 |
|---|---|
| API 契约 | 与实现一致，`contract.test.ts` 校验 |
| 模块清单 | 新增模块必须登记 |
| 变更日志 | 每个 release 有条目 |
| 运维 | 启动/测试/部署/排查四件事写清 |
| 路线图 | 每轮更新 |

## 8. 流程

| 项 | 基线 |
|---|---|
| 分支 | 短生命周期，命名规范 |
| PR | ≤400 行有效变更，模板填全 |
| 审查 | 非作者审查（子 Agent 或人工） |
| CI | 全绿才合并（`quality` → `e2e` / `audit` / `guard`） |
| main | 必须 PR + CI 绿，禁 force push |
| 发布 | 打 tag + release notes + 回滚说明 |
