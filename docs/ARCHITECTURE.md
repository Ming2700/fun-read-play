# 架构

## 总览

```
浏览器
  │  React Server Components + 少量 Client 组件
  ▼
Next.js 14 App Router  ─────────────────────────────┐
  │  src/app/page.tsx          首页（Server）        │
  │  src/app/games/[slug]      游戏页（Server 壳）    │
  │  src/app/read/[bookId]     阅读页（Server 取文）  │
  │  src/app/api/v1/**         REST 路由             │
  └───────────────┬──────────────────────────────────┘
                  ▼
            领域模块 src/modules
      games / reading / points / achievements / users
                  │
                  ▼
        基础设施 src/lib
   db(SQLite) · events · analytics · flags · http · validation
                  │
                  ▼
              data/app.db
```

## 分层规则

| 层 | 允许依赖 | 禁止 |
|---|---|---|
| `app/`（页面与 API） | `modules/`、`lib/`、`components/` | 直接写 SQL |
| `modules/`（领域） | `lib/`、同层模块的公开接口 | 依赖 React、依赖 `app/` |
| `lib/`（基础设施） | Node 内置、第三方工具库 | 依赖业务模块 |
| `components/`（视图） | `lib/client`、类型 | 直接访问 DB |

好处：领域逻辑可单测（3 个游戏的纯逻辑零 DOM 依赖），更换存储或 UI 时不牵动业务。

## 数据模型（MVP）

```
books(id, title, author, dynasty, description, source_json, chapter_count, char_count)
chapters(book_id, idx, title, content, char_count)          PK(book_id, idx)
readers(id, created_at, last_seen_at)                       匿名身份
reading_progress(reader_id, book_id, chapter_idx, percent)  PK(reader_id, book_id)
game_scores(id, reader_id, game_id, score, meta_json, created_at)
points_ledger(id, reader_id, delta, reason, ref_type, ref_id, created_at)
   UNIQUE(reader_id, reason, ref_type, ref_id)             幂等
achievements_unlocked(reader_id, achievement_id, unlocked_at)

索引：game_scores(reader_id, game_id) 与 game_scores(game_id, score DESC)、
points_ledger(reader_id)。SQLite 开启 WAL 与 foreign_keys（见 src/lib/db/index.ts）。
```

**为什么正文单独成表**：单行 7000 字左右，按章读取，避免一次把 130 万字读进内存。

**为什么积分用账本**：只追加、不改余额，`SUM(delta)` 得余额。便于审计、防刷、将来接排行榜与兑换。

## 事件总线

进程内同步总线（`src/lib/events/bus.ts`），订阅者异常不影响主流程。

```
game.completed   → 积分、成就、埋点
chapter.read     → 积分、成就、埋点
points.changed   → 埋点、未来的通知
achievement.unlocked → 埋点、未来的推送
```

升级路径：把 `emit` 换成消息队列 publish，订阅方改为消费者，业务代码不动。

## 扩展点（实现级）

| 扩展点 | 位置 | 新增方式 |
|---|---|---|
| 游戏 | `modules/games/metas.ts` + `components.tsx` | 加元数据 + 加组件映射 |
| 内容源 | `modules/reading/types.ts` 的 `ContentSourceAdapter` | 实现 `list/load`，注册后页面自动可用 |
| 成就 | `modules/achievements/defs.ts` | push 一条 `{id, check}` |
| 页面/导航 | `components/SiteNav.tsx` 的 `links` + `app/` 目录 | 加路由项 |
| 阅读主题 | `components/reading/Reader.tsx` 的 `Theme` 联合类型 | 加主题名 + CSS 变量 |
| Feature flag | `lib/flags.ts` 联合类型 + `.env` | 加名字，默认关闭 |
| 埋点 | `lib/analytics.ts` 的 sink | 换实现 |
| 存储 | `lib/db/index.ts` 的 `StorageAdapter` | 实现 Postgres 版 |

详细步骤见 [EXTENSIBILITY.md](EXTENSIBILITY.md)。

## 用户系统预留

MVP 用匿名 ID（localStorage）。将来接登录：

1. 新增 `users` 表（id, provider, external_id, created_at）
2. `readers.id` 保持不变，新增 `reader_bind(reader_id, user_id)`
3. 登录时把当前匿名 `reader_id` 绑定到账号，历史进度与积分无需迁移
4. 权限点：`reader`（默认）/ `editor`（内容管理）/ `admin`
5. 鉴权改为签名 Cookie 或 JWT，`x-reader-id` 保留作为兼容

不建空表，只留上述路径。

## 管理后台预留

计划功能与落点：

| 功能 | 落点 |
|---|---|
| 内容导入 | `POST /api/v1/admin/books`（校验 checksum + 章节完整性） |
| 来源审核 | 内容 PR 走 Content & Compliance 批准；后台只是展示 `source_json` |
| Feature flag 管理 | 读 `lib/flags`，未来接数据库覆盖 |
| 数据统计 | `game_scores` / `points_ledger` 聚合查询 |

flag：`admin_import`，默认关闭。

## 性能预算

| 指标 | 目标 | 现状 |
|---|---|---|
| 首屏 JS | < 150KB gzip | 87KB shared |
| 首页 TTFB | < 200ms（本地） | 服务端直读 SQLite |
| 章节切换 | < 100ms | 单章 SELECT，索引命中 |
| 构建产物 | < 5MB | 约 2.3MB |

## 横切层（v0.2.0 补齐）

| 能力 | 实现 | 说明 |
|---|---|---|
| 日志 | `lib/logger.ts` | 单行 JSON、脱敏、requestId、慢请求 |
| 错误 | `lib/errors.ts` + `app/error.tsx` | 错误码映射、5xx 不暴露、前端边界 |
| 健康 | `api/v1/health` | liveness / readiness 双探针 |
| 审计 | `lib/audit.ts` + `audit_log` 表 | 只追加，导入/配置/登录留痕 |
| 配置 | `lib/config.ts` + `instrumentation.ts` | 启动校验、敏感隔离 |
| 缓存 | `lib/cache.ts` | 接口 + 内存实现 |
| 任务 | `lib/tasks.ts` | 接口 + 同步执行 |
| 通知 | `lib/notify.ts` | 接口 + noop |
| 国际化 | `lib/i18n.ts` | 词典 + t() |

运行时序（一次 API 请求）：

```
请求 → guard() 生成 requestId
     → 业务 handler（读 DB / 模块）
     → 响应头写入 x-request-id
     → 记录 request / slow request 日志
异常 → toAppError() 收敛 → 4xx 暴露 / 5xx 通用 → 记录 error 日志
```

## 部署形态

- 单实例 Node + SQLite（WAL），适合个人/小站
- 反向代理负责 TLS、限流、静态缓存
- 横向扩展时换 Postgres（见 `StorageAdapter`）并抽离文件存储

详见 [DEPLOY.md](DEPLOY.md)。
