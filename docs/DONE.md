# 已完成归档

> 只追加。已完成功能不再重做，只维护与回归。
> 每项含：完成时间、PR、测试、文档、回归状态。

## v0.5.0 · Phase 3 用户中心（2026-12-12）

| 功能 | PR | 测试 | 文档 | 回归 |
|---|---|---|---|---|
| 阅读历史页 | #34 | 5 条 | — | ✅ |
| 游戏记录页 | #35 | 6 条 | — | ✅ |
| 收藏与书签（表+API） | #36 | 12 条 | — | ✅ |
| 收藏与书签 UI | #37 | 构建验证 | — | ✅ |
| 通知中心（含成就联动） | #38 | 10 条 | — | ✅ |
| 公告（列表/详情/发布） | #39 | 11 条 | — | ✅ |
| 设置页与账号级偏好 | #40 | 11 条 | — | ✅ |

**Phase 3 门禁**：6/6 项完成，304 测试全绿。

## v0.4.0 · Phase 2 账号与权限（2026-12-12）

| 功能 | PR | 测试 | 文档 | 回归 |
|---|---|---|---|---|
| 账号数据模型（users/sessions/reader_bind/login_attempts） | #29 | 24 条 | DATA.md 待补 | ✅ |
| scrypt 密码哈希 + 强度校验 | #29 | 同上 | — | ✅ |
| RBAC（4 角色 / 9 权限点） | #29 #31 | 同上 + 6 条 | SECURITY.md | ✅ |
| 注册/登录/登出/me/bind 五个 API | #30 | 12 条 | API.md 待补 | ✅ |
| 登录限流（5 次锁 10 分钟） | #29 #30 | 含在 24 条内 | SECURITY.md | ✅ |
| 审计查询接口（admin） | #31 | 6 条 | — | ✅ |
| 登录/注册页面 + 导航登录态 | #32 | 构建验证 | — | ✅ |

**Phase 2 门禁**：5/5 项完成，249 测试全绿。

## v0.3.0 · Phase 1 质量加固（2026-12-12）

| 功能 | PR | 测试 | 文档 | 回归 |
|---|---|---|---|---|
| 项目宪法（愿景/阶段/路线图/DoD/基线/自检） | #22 | — | 9 份文档 | ✅ |
| 性能基线脚本与实测 | #23 | 实测通过 | PERF_BASELINE.md | ✅ |
| 前端错误落审计表 | #24 | 5 条 | OBSERVABILITY.md | ✅ |
| 章节读取接入缓存 | #25 | 18 条 | MODULES / CONFIGURATION | ✅ |
| Playwright E2E 主链路 | #26 | 9 条 | README / QUALITY_BASELINE | ✅ |
| gitleaks secret 扫描进 CI | #27 | 假密钥实测检出 | SECURITY / QUALITY_BASELINE | ✅ |

**Phase 1 门禁**：5/5 项完成，全新 clone 回归通过，无 P0 缺陷。

## v0.2.0 · 系统层补齐（2026-12-12）

| 功能 | PR | 测试 | 文档 | 回归 |
|---|---|---|---|---|
| 结构化日志（JSON/脱敏/requestId/慢请求） | #14 | 13 条 | OBSERVABILITY.md | ✅ |
| 统一错误码 + 全局兜底 + 前端边界 | #15 | 12 条 | API.md / OBSERVABILITY.md | ✅ |
| 健康检查 liveness/readiness | #16 | 4 条 | OBSERVABILITY.md | ✅ |
| 审计事件（audit_log） | #17 | 5 条 | DATA.md / OBSERVABILITY.md | ✅ |
| 配置管理（启动校验/敏感隔离） | #18 | 9 条 | CONFIGURATION.md | ✅ |
| 缓存/通知/任务/i18n 抽象 | #19 | 11 条 | EXTENSIBILITY.md | ✅ |
| 系统审计与路线图重排 | #13 | — | SYSTEM_GAPS / BACKLOG / ROADMAP | ✅ |
| 架构文档 7 份 | #20 | — | MODULES / OBSERVABILITY / CONFIGURATION / DATA | ✅ |
| 系统报告 + README 运维章节 | #21 | — | SYSTEM_REPORT.md | ✅ |

**回归**：全新 clone，2 迁移、2 书 220 章、184 测试全绿、构建通过。

## v0.1.0 · 业务 MVP（2026-12-12）

| 功能 | PR | 测试 | 文档 | 回归 |
|---|---|---|---|---|
| 仓库骨架 + CI + 模板 | 1de9277 | smoke | CONTRIBUTING.md | ✅ |
| 依赖安全（Next 15 / React 19 / 漏洞清零） | #1 #11 | audit-gate | SECURITY.md | ✅ |
| 契约文档（PRD/架构/API/ADR） | #2 | contract.test | docs/API.md | ✅ |
| 数据层 + 迁移 + 事件总线 | #3 | migration 7 条 | DATA.md | ✅ |
| 积分账本 + 9 成就 + 匿名身份 | #4 | ledger 12 条 | ARCHITECTURE.md | ✅ |
| 3 个游戏 + 注册表 | #6 | 41 条 | EXTENSIBILITY.md | ✅ |
| 公版内容（西游记 100 回 / 三国 120 回） | #7 | content:verify | CONTENT_SOURCES.md | ✅ |
| 阅读器 + 主题注册表 | #8 | 31 条 | MODULES.md | ✅ |
| 页面 + 10 个 API 路由 | #10 | 集成验证 | API.md | ✅ |
| QA 测试套件（契约/积分/迁移/文档一致性） | #9 #12 | 57 条 | — | ✅ |
| 文档全套 | #5 | — | README / DEPLOY 等 | ✅ |

**回归**：全新 clone，130 测试全绿，10 个页面 200，v0.1.0 tag + release。

## 维护承诺

以下功能已稳定，**不重做**，只接受：

- 缺陷修复（fix/*）
- 性能优化（不改变行为）
- 测试补强
- 文档修正

| 功能 | 稳定版本 |
|---|---|
| 游戏逻辑与组件 | v0.1.0 |
| 阅读仓储与阅读器 | v0.1.0 |
| 积分账本幂等语义 | v0.1.0 |
| 错误码与响应封套 | v0.2.0 |
| 日志字段与脱敏规则 | v0.2.0 |
