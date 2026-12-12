# 变更日志

格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

### 计划中
- Next 15 + React 19 升级（消除 RSC DoS 豁免）
- Playwright E2E smoke
- 全文搜索（FTS5）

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
