# 系统能力差距清单

> 审计时间：2026-12-12　基线：v0.1.0（main `b6027fb`）
> 结论：业务 MVP 完整可用，**系统层（日志/错误码/审计/配置/缓存）基本空白**。

## 一、模块状态总表

| 模块 | 路径 | 状态 | MVP 必须 | 优先级 | Owner | 验收标准 |
|---|---|---|---|---|---|---|
| **业务层** | | | | | | |
| 游戏（3 个） | `modules/games` | ✅ 已实现 | 是 | — | Game | 41 测试通过 |
| 阅读（仓储+适配器） | `modules/reading` | ✅ 已实现 | 是 | — | Backend | 章节读取 + 完整性校验 |
| 积分账本 | `modules/points` | ✅ 已实现 | 是 | — | Backend | 幂等、余额=SUM |
| 成就 | `modules/achievements` | ✅ 已实现 | 是 | — | Backend | 9 条规则可求值 |
| 匿名身份 | `modules/users` | ✅ 已实现 | 是 | — | Backend | ID 校验 + 懒创建 |
| 用户登录/权限 | `modules/users` | 🕳 缺失 | 否 | P3 | Backend | 接口 + ADR 预留 |
| 管理后台 | `modules/admin` | 🕳 缺失 | 否 | P3 | Backend | 扩展点文档 |
| **接口层** | | | | | | |
| API v1（10 个） | `app/api/v1` | ✅ 已实现 | 是 | — | Backend | 全部 200/4xx 正确 |
| 统一响应封套 | `lib/http.ts` | ✅ 已实现 | 是 | — | Backend | `{ok,data}` / `{ok,error}` |
| **错误处理** | `lib/http.ts` | ⚠️ 部分 | 是 | **P0** | Backend | 错误码表 + 全局捕获 + 不泄露堆栈 |
| **日志** | — | 🕳 缺失 | 是 | **P0** | DevOps | 结构化 JSON + 脱敏 + 请求 ID |
| **审计事件** | — | 🕳 缺失 | 是 | **P0** | Backend | 导入/flag/管理操作留痕 |
| **健康检查** | `api/v1/health` | ⚠️ 部分 | 是 | **P0** | DevOps | 加 readiness + 版本 + 慢查询标记 |
| **配置管理** | `lib/flags.ts` | ⚠️ 部分 | 是 | **P1** | Architect | 环境分层 + 启动校验 + 敏感隔离 |
| 限流 | — | 🕳 缺失 | 否 | P2 | DevOps | 接口 + 文档预留 |
| **数据层** | | | | | | |
| SQLite 适配器 | `lib/db` | ✅ 已实现 | 是 | — | Backend | WAL/外键/事务 |
| 迁移 | `scripts/migrate.ts` | ✅ 已实现 | 是 | — | Backend | 幂等 + schema_migrations |
| 种子数据 | `scripts/seed.ts` | ✅ 已实现 | 是 | — | Content | 三重校验 |
| 备份/恢复 | `docs/DEPLOY.md` | ⚠️ 部分 | 是 | P1 | DevOps | 脚本化 + 演练记录 |
| 软删除 | — | 🕳 缺失 | 否 | P2 | Backend | 文档说明（当前硬删） |
| **可观测性** | | | | | | |
| 埋点抽象 | `lib/analytics.ts` | ⚠️ 部分 | 是 | P1 | Backend | 补 requestId、接 logger |
| 指标 / `/metrics` | — | 🕳 缺失 | 否 | P2 | DevOps | 接口 + 文档预留 |
| 告警 | — | 🕳 缺失 | 否 | P3 | DevOps | 文档预留 |
| **横切能力** | | | | | | |
| Feature flags | `lib/flags.ts` | ✅ 已实现 | 是 | — | Architect | env 驱动、默认关 |
| 事件总线 | `lib/events` | ✅ 已实现 | 是 | — | Backend | 订阅隔离 |
| 缓存 | — | 🕳 缺失 | 否 | P2 | Backend | 接口 + 内存实现 |
| 任务调度 | `scripts/*` | ⚠️ 部分 | 否 | P2 | DevOps | 队列接口 + 脚本说明 |
| 通知 | — | 🕳 缺失 | 否 | P3 | Backend | 接口预留 |
| 搜索 | — | 🕳 缺失 | 否 | P2 | Backend | 函数位 + FTS5 方案 |
| 国际化 | — | 🕳 缺失 | 否 | P3 | Frontend | 文案集中 + 接口 |
| 前端错误边界 | — | 🕳 缺失 | 是 | **P0** | Frontend | error.tsx + 上报 |
| **安全** | | | | | | |
| 输入校验 | `lib/validation.ts` | ✅ 已实现 | 是 | — | Backend | zod 全量 |
| CSP / 安全头 | `next.config.mjs` | ✅ 已实现 | 是 | — | DevOps | 6 项头 |
| CSRF | 设计层规避 | ⚠️ 部分 | 是 | P1 | Security | 文档说明（无 Cookie 鉴权） |
| 依赖审计 | `scripts/audit-gate.mjs` | ✅ 已实现 | 是 | — | DevOps | fail-closed |
| Secret 扫描 | — | 🕳 缺失 | 是 | P1 | DevOps | CI 加 gitleaks 或等价 |
| 权限点 | — | 🕳 缺失 | 否 | P3 | Backend | 模型文档预留 |

图例：✅ 已实现　⚠️ 部分（能用但缺关键能力）　🕳 缺失　🧱 空壳（有文件无实现）

## 二、代码质量问题（审计发现）

| # | 问题 | 影响 | 处理 |
|---|---|---|---|
| Q1 | `src/lib/client/lib-client/reader.ts` 冗余嵌套目录 | 打包体积 + 混乱 | 本迭代清理 |
| Q2 | 错误码散落在各 route 字符串里，无集中定义 | 前端无法稳定判断 | P0 抽 `lib/errors.ts` |
| Q3 | 无请求 ID，日志无法串联 | 线上排查困难 | P0 logger 注入 |
| Q4 | `console.error` 直接输出对象 | 生产日志不可解析 | P0 统一 logger |
| Q5 | 无前端错误边界 | 单页异常整站白屏 | P0 `app/error.tsx` |
| Q6 | `analytics.ts` 的 sink 在内存里无限累积（虽有 200 上限但无结构） | 无法接真实平台 | P1 接 logger + 采样 |
| Q7 | 无慢请求/慢查询标记 | 性能退化不可见 | P0 logger 加 duration |

## 三、补齐计划（本迭代）

| 顺序 | 内容 | 交付 | PR |
|---|---|---|---|
| 1 | 本清单 + BACKLOG + 计划 | `docs/SYSTEM_GAPS.md`、`docs/BACKLOG.md` | #13 |
| 2 | 日志模块（结构化/脱敏/请求 ID/慢请求） | `lib/logger.ts` + 测试 | #14 |
| 3 | 错误码 + 全局异常 + 前端错误边界 | `lib/errors.ts`、`app/error.tsx` + 测试 | #15 |
| 4 | 健康检查增强（readiness/版本/DB 延迟） | `api/v1/health` + 测试 | #16 |
| 5 | 审计事件（导入/flag/管理操作） | `lib/audit.ts` + 表 + 测试 | #17 |
| 6 | 配置管理（分层/校验/敏感隔离） | `lib/config.ts` + 测试 | #18 |
| 7 | 预留接口（cache/i18n/tasks/metrics） | 接口 + 内存实现 + 文档 | #19 |
| 8 | 架构文档 7 份 | `MODULES.md` `OBSERVABILITY.md` 等 | #20 |
| 9 | README + SYSTEM_REPORT + CHANGELOG | 文档 | #21 |

**不做**（明确排除，见 BACKLOG）：登录、管理后台 UI、通知、告警平台、真实指标后端。
