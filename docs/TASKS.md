# 任务板

> Orchestrator 维护。每阶段更新状态，PR 编号与分支对应。

## 角色与所有权矩阵

| 角色 | 负责范围 | 否决权 |
|---|---|---|
| Orchestrator | 任务拆解、里程碑、合并队列、状态报告 | 合并顺序 |
| PM | `docs/PRD.md`、验收标准、范围控制 | 范围蔓延 |
| Architect | `docs/ARCHITECTURE.md`、`docs/API.md`、ADR、依赖审批 | 架构变更 |
| Frontend | `src/app/**`、`src/components/**` | — |
| Backend | `src/lib/**`、`src/modules/**`、`scripts/**`、迁移 | 数据模型 |
| Content & Compliance | `content/**`、`docs/CONTENT_SOURCES.md` | 内容 PR |
| QA | `tests/**`、E2E、缺陷清单 | 质量门禁 |
| Security / DevOps | `.github/workflows/**`、Dockerfile、依赖审计 | 安全 PR |
| Reviewer | 交叉审查（作者不得自审） | 合并 |
| Docs | README、CONTRIBUTING、CHANGELOG、文档索引 | — |
| Release Manager | tag、CHANGELOG、回滚方案 | 发布 |

## 里程碑

| 里程碑 | 内容 | 状态 |
|---|---|---|
| M0 | 仓库、main、CI、模板、任务板 | 进行中 |
| M1 | 契约：PRD / 架构 / API / 事件 / ADR | 待开始 |
| M2 | 后端核心、内容、前端页面（并行小 PR） | 待开始 |
| M3 | 测试、文档、质量门禁 | 待开始 |
| M4 | 集成、E2E、验收、RC tag | 待开始 |
| M5 | 扩展演示、正式发布 | 待开始 |

## 任务清单

| # | 任务 | Owner | 分支 | PR | 状态 |
|---|---|---|---|---|---|
| 1 | 仓库骨架 + CI + 模板 | DevOps | `chore/bootstrap` | — | 进行中 |
| 2 | 契约文档（PRD/架构/API/ADR） | Architect | `docs/contracts` | — | 待开始 |
| 3 | 数据层 + 迁移 + 存储抽象 | Backend | `feat/data-layer` | — | 待开始 |
| 4 | 游戏模块（3 个游戏 + 注册表） | Frontend | `feat/games` | — | 待开始 |
| 5 | 阅读模块（仓储 + 内容源适配器） | Backend | `feat/reading` | — | 待开始 |
| 6 | 积分账本 + 成就 | Backend | `feat/points-achievements` | — | 待开始 |
| 7 | API v1 路由 | Backend | `feat/api-v1` | — | 待开始 |
| 8 | 公版内容导入 + 来源记录 | Content | `content/public-domain` | — | 待开始 |
| 9 | 页面与组件 | Frontend | `feat/pages` | — | 待开始 |
| 10 | 单元测试 + E2E smoke | QA | `test/suite` | — | 待开始 |
| 11 | 部署方案 + Docker + 回滚 | DevOps | `chore/deploy` | — | 待开始 |
| 12 | 扩展演示（新增游戏走注册表） | Frontend | `demo/registry` | — | 待开始 |

## 依赖图

```
1 骨架
└─ 2 契约
   ├─ 3 数据层 ─┬─ 5 阅读 ─┬─ 7 API ─┐
   │            ├─ 6 积分成就 ┘        ├─ 10 测试 ─ 11 部署 ─ 12 演示
   │            └─ 4 游戏 ────────────┘
   ├─ 8 内容（依赖 5 的类型契约）
   └─ 9 页面（依赖 7 的 API 契约，可用 mock 并行）
```

## 合并队列

| 顺序 | PR | 风险 | 状态 |
|---|---|---|---|
| 1 | 骨架 | 低 | 进行中 |
| 2 | 契约 | 低 | — |
| 3 | 数据层 | 中（迁移） | — |
| 4 | 内容 | 中（合规） | — |
| 5 | 后端模块 | 中 | — |
| 6 | API | 中 | — |
| 7 | 前端 | 低 | — |
| 8 | 测试 | 低 | — |
| 9 | 部署 | 中 | — |

## 风险登记

| 风险 | 影响 | 应对 |
|---|---|---|
| 私有免费仓库不支持分支保护 | 无法强制阻止直推 main | CI 检查 + 审查记录；升 Pro 后一键启用（见 ADR-004） |
| SQLite 单实例 | 高并发写入受限 | MVP 单实例部署；扩展路径见 ARCHITECTURE |
| 公版文本转录质量 | 个别字词可能有误 | 章节数/字数/序号三重校验 + 来源可追溯 |
| 长文本 JSON 体积（3.9MB） | 首次导入稍慢 | 拆分章节存表，按需读取；已实测 3 秒内完成 |
