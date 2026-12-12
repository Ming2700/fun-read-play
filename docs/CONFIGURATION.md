# 配置

## 环境分层

| 环境 | NODE_ENV | 特点 |
|---|---|---|
| 开发 | `development` | 全部默认值可用，日志 debug |
| 测试 | `test` | 日志静默，DB 用临时文件 |
| 生产 | `production` | 强制 `DATABASE_FILE`，错误不暴露堆栈 |

`src/instrumentation.ts` 在服务端启动时执行 `assertConfig()`，**配置非法直接让进程起不来**。

## 环境变量

### 服务端（含敏感）

| 变量 | 默认 | 敏感 | 说明 |
|---|---|---|---|
| `NODE_ENV` | `development` | — | `development\|test\|production` |
| `DATABASE_FILE` | `./data/app.db` | ✅ | SQLite 文件路径；生产必填 |
| `LOG_LEVEL` | `info` | — | `debug\|info\|warn\|error\|silent` |
| `SLOW_REQUEST_MS` | `500` | — | 慢请求阈值（50–60000） |
| `CHAPTER_CACHE` | `on` | — | 章节缓存开关：`off` 时 `getChapter` 直连数据库（排查「是不是缓存的问题」） |
| `CHAPTER_CACHE_TTL_MS` | `300000` | — | 章节缓存 TTL（毫秒，正数才生效；非法值回退默认 5 分钟） |
| `ADMIN_PASSWORD` | 无 | ✅ | 仅校验存在性，永不打印 |

> 缓存作用域：`lib/cache` 是**进程内**内存实现。`next dev` 多 worker、PM2 cluster、
> 多实例部署时各进程各有一份，`CHAPTER_CACHE` 只对读它的那个进程生效，内容导入后的
> 失效也只清当前进程。要跨进程一致必须换 Redis（实现同一个 `CacheStore` 接口，
> 调用方不改）。详见 `docs/MODULES.md` 的 reading 模块说明。

### 公开（`NEXT_PUBLIC_`，会打进客户端）

| 变量 | 默认 | 说明 |
|---|---|---|
| `NEXT_PUBLIC_SITE_NAME` | `Fun Read Play` | 站点名 |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | 必须是合法 URL |
| `NEXT_PUBLIC_FEATURE_FLAGS` | 空 | 逗号分隔，出现即开启 |
| `NEXT_PUBLIC_ANALYTICS` | `console` | `console\|noop` |

## 敏感配置隔离

1. `.env` 在 `.gitignore` 中，永不入库
2. `lib/config.ts` 的 `SENSITIVE_KEYS` 列出敏感项，`describeConfig()` 只返回「键名 + 是否存在」
3. `assertConfig()` 抛错时只输出键名与原因
4. 日志模块的脱敏规则同样覆盖这些键名

## Feature flags

| flag | 默认 | 说明 | 现状 |
|---|---|---|---|
| `leaderboard` | 关 | 排行榜 | 未实现 |
| `comments` | 关 | 评论 | 未实现 |
| `bookmarks` | 关 | 书签 | 未实现 |
| `admin_import` | 关 | 管理后台导入 | 未实现 |
| `daily_challenge` | 关 | 每日挑战 | 未实现 |

开启方式：`.env` 里 `NEXT_PUBLIC_FEATURE_FLAGS=daily_challenge,leaderboard`。

**规则：未完成功能默认关闭**，UI 上可显示「开发中」占位。

## 配置校验失败示例

```
配置校验失败，请检查 .env：
  - LOG_LEVEL: Invalid enum value. Expected 'debug' | 'info' | 'warn' | 'error' | 'silent'
  - DATABASE_FILE: 生产环境必须显式配置
```

注意：不含任何值，只有键名与原因。
