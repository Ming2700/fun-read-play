# 系统模块补齐报告

> 迭代：v0.2.0　时间：2026-12-12　范围：只补系统能力，未新增业务功能

## 一、已落地（9 个模块）

| 模块 | 交付 | 测试 | PR |
|---|---|---|---|
| 结构化日志 | `lib/logger.ts`：单行 JSON、脱敏三层、requestId、慢请求 warn | 13 条 | #14 |
| 统一错误 | `lib/errors.ts`：9 个错误码；`guard` 收敛异常；`app/error.tsx` 前端边界；客户端上报接口 | 12 条 | #15 |
| 健康检查 | liveness（不查库）/ readiness（`?deep=1` 查库 + 延迟），版本号 | 4 条 | #16 |
| 审计事件 | `audit_log` 表 + `lib/audit.ts`；内容导入留痕；写失败不阻断 | 5 条 | #17 |
| 配置管理 | `lib/config.ts` zod 校验；`instrumentation.ts` 启动 fail fast；敏感隔离 | 9 条 | #18 |
| 缓存抽象 | `CacheStore` + `MemoryCache`（TTL/前缀失效/统计） | 11 条（合并计） | #19 |
| 通知抽象 | `Notifier` + noop（收件人脱敏） | 同上 | #19 |
| 任务抽象 | `TaskRunner` + `registerTask`（同步执行） | 同上 | #19 |
| 国际化 | `lib/i18n.ts` 词典 + `t()`，中英键集合对齐 | 同上 | #19 |

## 二、预留（有接口无业务实现）

| 项 | 现状 | 接入点 |
|---|---|---|
| 登录 / 权限点 | 匿名 ID + 角色模型文档 | `docs/SECURITY.md#权限点预留` |
| 管理后台 | 扩展点文档 + flag `admin_import` | `docs/EXTENSIBILITY.md` |
| 指标 `/metrics` | 文档 + 数据源说明 | `docs/OBSERVABILITY.md#指标预留` |
| 告警 | 规则表 | `docs/OBSERVABILITY.md#告警预留` |
| 限流 | 错误码 `rate_limited` + 方案 | `docs/SECURITY.md#限流预留` |
| 全文搜索 | 函数位 + FTS5 方案 | `docs/ROADMAP.md` |
| Secret 扫描 | 计划（gitleaks） | `docs/SECURITY.md` |

## 三、明确未开发（不做，非遗漏）

视频直播、付费会员、评论弹幕、多租户、原生 App、爬取非公版内容。
理由见 `docs/BACKLOG.md#暂不做`。

## 四、验证证据

全新 clone（`git clone` → `npm ci` → `migrate` → `seed` → `test` → `build`）：

```
迁移     2 个（001_init + 002_audit_log），幂等
导入     2 本书 / 220 章 / 131.8 万字，0 警告
测试     16 个文件 / 184 个用例 全绿
构建     通过，13 条路由
审计     audit_log 有 content.import 记录
```

## 五、风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| 日志量增加 | 磁盘/成本 | 文档给了 Docker/systemd 轮转配置；采样方案已写 |
| 生产新增必填 `DATABASE_FILE` | 老部署升级可能起不来 | `.env.example` 已含；启动错误信息明确指向该键 |
| 健康检查语义变更 | 反代原来靠 `/health` 判断 DB，现默认不查库 | 文档明确：存活用默认，验收用 `?deep=1` |
| 审计表无限增长 | 长期体积 | 保留策略写在 `docs/DATA.md`，归档留待下一迭代 |
| 缓存未接入业务 | 收益未体现 | 接口已就绪，接入属 v0.3.0 |

## 六、下一迭代建议

1. **缓存落地**：章节读取接 `cache`，实测命中率
2. **Secret 扫描**：CI 加 gitleaks（public 仓库也可开原生扫描）
3. **E2E**：Playwright 覆盖「首页 → 游戏 → 阅读 → 积分」全链路
4. **指标**：`/metrics` + Prometheus，配合已有日志做告警
5. **限流**：反代层先上，应用层用 `rate_limited` 错误码
6. **审计查询页**：`audit_log` 已有数据，缺只读 UI（flag `admin_import` 下）
