# 模块清单

> 每个模块的职责、输入输出、依赖、Owner、扩展方式、测试位置。
> 新增模块必须在此登记。

## 领域模块 `src/modules/`

### games（游戏）

| 项 | 内容 |
|---|---|
| 职责 | 三个游戏的元数据、纯逻辑、React 组件、注册表 |
| 输入 | `difficulty`、`onFinish(score, meta)` |
| 输出 | `GameMeta[]`、渲染组件、`onFinish` 回调 |
| 依赖 | `lib/logger`、`lib/client`（仅组件） |
| Owner | Game-Agent |
| 扩展 | `metas.ts` 加元数据 + `components.tsx` 加映射（见 EXTENSIBILITY#新增游戏） |
| 测试 | `tests/games-2048.test.ts`、`games-snake`、`games-memory`（41 条） |

**关键约束**：元数据（`metas.ts`）不能带 `'use client'`，否则 Server Component 无法读取。

### reading（阅读）

| 项 | 内容 |
|---|---|
| 职责 | 书籍/章节仓储、完整性校验、内容源适配器契约、主题注册表 |
| 输入 | `bookId`、`chapterIdx` |
| 输出 | `BookSummary`、`Chapter`、`verifyBook()` 报告 |
| 依赖 | `lib/db`、`lib/cache`、`lib/logger` |
| Owner | Reading-Agent / Backend |
| 扩展 | 实现 `ContentSourceAdapter` 接入新源 |
| 缓存 | `getChapter` 走 `lib/cache`，key `chapter:{bookId}:{idx}`，TTL `CHAPTER_CACHE_TTL_MS`（默认 5 分钟）；`CHAPTER_CACHE=off` 直连库；导入后按 `chapter:` 前缀失效 |
| 测试 | `tests/reading-themes.test.ts`、`reading-reader.test.ts`（30 条）、`chapter-cache.test.ts`（18 条） |

**章节缓存边界**：

- 只缓存存在的章节，不缓存 `null` —— 内容补录后不会残留「查不到」的假结果。
- 缓存是**进程内**的：`next dev` 多 worker、PM2 cluster、多实例部署各自持有一份，
  互不可见也互不可失效。`scripts/seed.ts` 导入后调 `cache.delByPrefix('chapter:')`
  只对本进程有效。**多进程/多实例场景必须换 Redis 等共享实现**（实现同一个
  `CacheStore` 接口即可，调用方不改），否则其它进程会在 TTL 内继续返回旧正文。
- 命中/未命中以 `debug` 级记录（字段 `bookId`、`chapterIdx`、`hit`）；
  `GET /api/v1/health?deep=1` 的 `cache` 字段（`size/hits/misses/hitRate`）用于线上判断
  缓存是否真的在起作用。排查「是不是缓存的问题」时先 `CHAPTER_CACHE=off` 复现一次。

### points（积分）

| 项 | 内容 |
|---|---|
| 职责 | 只追加账本、幂等入账、余额聚合 |
| 输入 | `readerId`、`delta`、`reason`、`refType`、`refId` |
| 输出 | 是否首次入账、余额、流水 |
| 依赖 | `lib/db`、`lib/events` |
| Owner | Backend-B |
| 扩展 | 新积分来源只需调用 `earn()`，幂等键自带 |
| 测试 | `tests/ledger.test.ts`（12 条） |

### achievements（成就）

| 项 | 内容 |
|---|---|
| 职责 | 成就规则注册与求值 |
| 输入 | `readerId` + `ReaderStats` |
| 输出 | 新解锁的成就列表 |
| 依赖 | `lib/db`、`lib/events` |
| Owner | Backend-B |
| 扩展 | `defs.ts` push 一条 `{id, check}` |
| 测试 | `tests/ledger.test.ts`（间接覆盖 evaluate） |

### users（身份）

| 项 | 内容 |
|---|---|
| 职责 | 匿名读者 ID 校验与懒创建 |
| 输入 | `x-reader-id` 请求头 |
| 输出 | 合法的 readerId 或 null |
| 依赖 | `lib/db` |
| Owner | Backend |
| 扩展 | 登录接入时加 `reader_bind` 表，匿名 ID 不变 |
| 测试 | 由 API 集成测试覆盖 |

## 基础设施 `src/lib/`

| 模块 | 职责 | 测试 |
|---|---|---|
| `db` | SQLite 适配器（WAL/外键/事务） | `migration.test.ts` |
| `logger` | 结构化日志、脱敏、请求 ID | `logger.test.ts`（13） |
| `errors` | 错误码、AppError | `errors.test.ts`（12） |
| `http` | 响应封套、guard、requestId | `errors.test.ts` |
| `audit` | 审计事件落库 | `audit.test.ts`（5） |
| `config` | 配置校验、敏感隔离 | `config.test.ts`（9） |
| `events` | 进程内领域事件总线 | 由 ledger 测试间接覆盖 |
| `analytics` | 埋点抽象 | 无（纯转发） |
| `flags` | feature flags | 无（纯读取） |
| `cache` | 缓存抽象 + 内存实现 | `ports.test.ts`（11） |
| `notify` | 通知抽象 + noop | `ports.test.ts` |
| `tasks` | 任务抽象 + 同步执行 | `ports.test.ts` |
| `i18n` | 文案字典 | `ports.test.ts` |
| `validation` | zod schema | `validation.test.ts`（27） |

## 接口层 `src/app/api/v1/`

| 路由 | 方法 | 依赖模块 |
|---|---|---|
| `health` | GET | db |
| `books` | GET | reading |
| `books/[id]` | GET | reading |
| `books/[id]/chapters/[index]` | GET | reading |
| `books/[id]/verify` | GET | reading |
| `games` | GET | games |
| `progress` | GET/POST | users, reading, points, achievements, events |
| `scores` | POST | users, games, points, achievements, events |
| `points` | GET | users, points |
| `achievements` | GET | users, achievements |
| `client-error` | POST | logger |

## 页面 `src/app/`

| 路由 | 渲染 | 数据来源 |
|---|---|---|
| `/` | Server | reading + games（直读 DB） |
| `/games` | Server | games 元数据 |
| `/games/[slug]` | Server 壳 + Client 游戏 | games 注册表 |
| `/read` | Server | reading |
| `/read/[bookId]` | Server | reading |
| `/read/[bookId]/[index]` | Server + Client Reader | reading |
| `/profile` | Client | points + achievements API |
