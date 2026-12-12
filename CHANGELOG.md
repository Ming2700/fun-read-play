# 变更日志

格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [0.3.0] - 2026-12-12

### 新增（Phase 1 质量加固）
- **项目宪法**：VISION / PHASES / LIVING_ROADMAP / DONE / FEATURE_MATRIX /
  DEFINITION_OF_DONE / QUALITY_BASELINE / SELF_CHECK（#22）
- **章节缓存**：命中快 30–38 倍，`?deep=1` 暴露命中率，`CHAPTER_CACHE=off` 可回退（#25）
- **Playwright E2E**：9 条用例覆盖首页→游戏→阅读→积分主链路（#26）
- **Secret 扫描**：gitleaks 进 CI，PR 区间扫描，假密钥实测阻断（#27）
- **性能基线**：`npm run perf:baseline` 测量体积与耗时（#23）
- **前端错误落库**：`audit_log` action=`client.error`，可按页面统计（#24）

### 变更
- CI 新增 `e2e` 与 `secrets` 两个 job
- `.gitignore` 补 `playwright-report/`、`test-results/`

### 已知限制
- 章节缓存为进程内内存，多实例不共享，生产需换 Redis（已在文档标注）
- E2E 在无浏览器环境需 `E2E_CHROMIUM_PATH` 指定 Chrome

## [Unreleased]

### 计划中
- 缓存接入章节读取（接口已就绪）
- Playwright E2E smoke
- 全文搜索（FTS5）
- Secret 扫描进 CI

## [0.2.0] - 2026-12-12

### 新增（系统层，无业务变更）
- 结构化日志：单行 JSON、三层脱敏、requestId、慢请求 warn（13 测试）
- 统一错误码 9 个 + `guard` 全局兜底 + 前端错误边界 + 客户端上报（12 测试）
- 健康检查：liveness / readiness 双探针、版本号、DB 延迟（4 测试）
- 审计事件：`audit_log` 表，内容导入留痕（5 测试）
- 配置管理：zod 校验、启动 fail fast、敏感隔离（9 测试）
- 四个抽象接口：缓存（内存实现）、通知（noop）、任务（同步）、国际化（11 测试）
- 文档 7 份：MODULES / OBSERVABILITY / CONFIGURATION / DATA / SYSTEM_GAPS /
  BACKLOG / SYSTEM_REPORT，并更新 SECURITY / EXTENSIBILITY / ARCHITECTURE

### 变更
- `fail()` 支持传错误码自动映射 HTTP 状态与用户文案（旧调用兼容）
- 健康检查默认不查库，readiness 走 `?deep=1`
- 生产环境强制 `DATABASE_FILE`

### 修复
- 迁移测试改为动态断言，新增迁移不再需要改测试
- 清理 `src/lib/client/lib-client/` 冗余嵌套目录

## [0.1.0] - 待发布

### 新增
- 三个原创小游戏：2048、贪吃蛇、记忆翻牌（键盘 + 触屏，最高分本地保存）
- 公版阅读：西游记 100 回（723,527 字）、三国演义 120 回（594,453 字）
- 阅读器：目录、上下章、进度保存、字号调节、三种主题
- 积分账本：只追加、幂等、余额由 SUM 推导
- 9 条成就与自动求值
- 匿名身份（localStorage），不采集个人信息
- `/api/v1` 版本化接口与统一响应封套
- Feature flags、事件总线、埋点抽象
- 迁移机制（版本化 SQL + schema_migrations）
- 内容完整性三重校验（导入 / CI / 在线）

### 工程
- CI：lint / typecheck / test / 内容校验 / build / 依赖审计门禁
- 依赖审计采用显式豁免机制，豁免项登记在 SECURITY.md
- 提交模板、Issue 模板、CODEOWNERS

### 安全
- 全部写接口 zod 校验，SQL 全参数化
- CSP、X-Frame-Options、nosniff、Referrer-Policy
- 修复：普通用户 keepOwner 越权写；改密不校验旧密码；未登录可读隐私字段
