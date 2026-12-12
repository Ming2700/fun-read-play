# 容量与承载

> 压测脚本：`npm run load:test`（环境变量 `BASE_URL` / `CONCURRENCY` / `DURATION`）

## 测试环境

| 项 | 值 |
|---|---|
| 机器 | 腾讯云轻量 4 核 4G（ap-shanghai） |
| 运行时 | Node 24.19.0 |
| 存储 | SQLite（WAL） |
| 并发 | 20 |
| 时长 | 每场景 8 秒 |
| 限流 | 关闭（`RATE_LIMIT_MAX=100000`，测真实上限） |

## 结果（2026-12-12）

| 场景 | RPS | p50 | p95 | p99 |
|---|---|---|---|---|
| `GET /api/v1/books`（读，直查库） | 976 | 16 ms | 37 ms | 56 ms |
| `GET /api/v1/books/xiyouji/chapters/1`（章节，走缓存） | 939 | 18 ms | 38 ms | 47 ms |
| `GET /read/xiyouji/1`（SSR 页面渲染） | 177 | 108 ms | 152 ms | 228 ms |
| `GET /api/v1/health`（不限流） | 1392 | 12 ms | 25 ms | 32 ms |

## 结论

**纯 API 约 900–1000 RPS**，页面渲染约 177 RPS。

按 4 核 4G 单实例估算：

| 指标 | 容量 |
|---|---|
| 日均 API 请求 | 约 8000 万次（按 900 RPS 满打满算，实际远低于此） |
| 并发在线用户 | 约 50–100（按每用户 10 秒 1 请求估算） |
| 页面浏览 | 约 1500 万 PV/天（按 177 RPS 计） |

**对「自己用 + 少量朋友」完全够用**，距离瓶颈还有很大余量。

## 瓶颈在哪

| 环节 | 观察 | 优化方向 |
|---|---|---|
| SSR 页面 | 108ms p50，是 API 的 6 倍 | 加页面级缓存 / ISR |
| 章节缓存 | 命中与未命中差异不大（18 vs 16ms） | 说明瓶颈不在 DB 而在框架层 |
| 数据库 | SQLite 单写者，WAL 下读并发好 | 写入量上去后换 Postgres |

## 何时需要扩容

| 信号 | 阈值 | 动作 |
|---|---|---|
| API p95 > 200ms | 持续 10 分钟 | 加实例 + 反代负载均衡 |
| 单实例 CPU > 70% | 持续 10 分钟 | 升级配置或加实例 |
| 写入锁等待 | 出现 `SQLITE_BUSY` | 换 Postgres |
| 缓存命中率低 | < 50% | 换 Redis（多实例共享） |

## 多实例注意事项

1. **限流**：内存计数各实例独立，实际阈值 = 配置 × 实例数。需 Redis 实现全局限流
2. **缓存**：同上，章节缓存各存一份
3. **SQLite**：多实例写同一文件会锁冲突，必须换 Postgres
4. **会话**：已存库，天然支持多实例

## 复现方式

```bash
# 1. 准备
npm ci && cp .env.example .env
npm run db:migrate && npm run db:seed
npm run build

# 2. 起服务（生产模式必须显式给 DATABASE_FILE）
PORT=3100 DATABASE_FILE=./data/app.db npm start &

# 3. 压测
BASE_URL=http://127.0.0.1:3100 CONCURRENCY=20 DURATION=8 npm run load:test
```

## 未做的事

- **未做长时压测**（8 秒 vs 1 小时），内存泄漏未验证
- **未做写压测**（游戏分数写入会污染数据，且 SQLite 单写者特性明显）
- **未做慢查询分析**（当前查询都有索引，无慢查询迹象）
- **未做前端性能分析**（Lighthouse 未跑）
