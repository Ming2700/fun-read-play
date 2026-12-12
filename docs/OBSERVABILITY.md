# 可观测性

## 日志

### 格式

单行 JSON 输出到 **stdout**（Docker / systemd journal 直接采集），不写文件。

```json
{"ts":"2026-12-12T02:45:06.278Z","level":"info","module":"audit","msg":"audit",
 "action":"content.import","actor":"system:seed","result":"ok","requestId":"req_x_1"}
```

### 字段规范

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ts` | ISO8601 | 是 | 服务器时间（UTC） |
| `level` | `debug\|info\|warn\|error` | 是 | 级别 |
| `module` | string | 否 | 模块名：`api` / `audit` / `health` / `boot` / `client` |
| `msg` | string | 是 | 简短事件名，英文，不含变量 |
| `requestId` | string | 否 | 形如 `req_xxx_yyy`，同一次请求的所有日志一致 |
| `readerId` | string | 否 | 匿名读者 ID（非个人信息） |
| `code` | string | 否 | 错误码，与 `lib/errors.ts` 一致 |
| `durationMs` | number | 否 | 耗时 |
| `err` | object | 否 | `{name, message, stack?}`，生产不带 stack |
| 其他 | any | 否 | 业务字段，已脱敏 |

### 级别约定

| 级别 | 用途 |
|---|---|
| `debug` | 开发排查，生产默认关闭 |
| `info` | 正常请求、审计、启动 |
| `warn` | 慢请求（>500ms）、慢 DB 探针（>200ms）、可恢复异常 |
| `error` | 未捕获异常、审计写失败、客户端错误上报 |

### 脱敏规则

1. **键名命中** `/pass(word)?|pwd|token|secret|api[-_]?key|authorization|cookie|session|phone|mobile/i` → 整值替换为 `***`
2. **值匹配**：手机号 `1[3-9]\d{9}` → `138****78`；`Bearer xxx` → `Bearer ***`；24 位以上十六进制 → `***`
3. 嵌套对象递归脱敏，深度上限 6，数组最多 50 项
4. 错误对象只保留 `name`/`message`，`stack` 仅非生产输出
5. 配置错误只输出**键名**，绝不输出值

### 保留与轮转

| 环境 | 策略 |
|---|---|
| Docker | `docker logs` 默认 json-file，建议配 `max-size=10m max-file=3` |
| systemd | journald，`SystemMaxUse=200M` |
| 生产建议 | 采集到 Loki / CloudWatch / 阿里云 SLS，保留 7–30 天 |

### 采样

MVP 全量输出。日志量大时可对 `info` 级别按 10% 采样（`warn`/`error` 不采样），在 `logger.ts` 的 `emit` 里加判定即可。

## 请求 ID

- `guard()` 为每个 API 请求生成 `req_<base36时间>_<随机6位>`
- 响应头回写 `x-request-id`
- 前端错误上报带上该 ID（`error.tsx` 的 digest 与服务端日志可交叉检索）

## 错误码

见 `src/lib/errors.ts`，与 `docs/API.md` 的错误码表一一对应。QA 的 `contract.test.ts` 会检测漂移。

| code | HTTP | 用户提示 |
|---|---|---|
| `validation_error` | 422 | 提交的内容不符合要求 |
| `no_reader` | 401 | 身份信息缺失 |
| `not_found` | 404 | 内容不存在 |
| `bad_index` | 422 | 章节序号不正确 |
| `unknown_game` | 404 | 游戏不存在 |
| `forbidden` | 403 | 没有权限 |
| `conflict` | 409 | 数据已被修改 |
| `rate_limited` | 429 | 操作太频繁 |
| `internal_error` | 500 | 服务器出了点问题 |

## 健康检查

```bash
# liveness：不查库，反代可高频探测
curl -s http://127.0.0.1:3000/api/v1/health
# {"ok":true,"data":{"status":"ok","version":"0.1.0","uptimeSec":10,"requestId":"req_..."}}

# readiness：查库，失败返回 503 db_unavailable
curl -s "http://127.0.0.1:3000/api/v1/health?deep=1"
```

反代建议：`/api/v1/health` 做存活探测（10s 间隔），部署后手工跑一次 `?deep=1` 验收。

## 前端错误查询

前端错误双写：结构化日志（实时）+ `audit_log`（持久）。

```bash
# 最近的客户端错误
sqlite3 data/app.db "select created_at, target_id, json_extract(detail_json,'$.message')
  from audit_log where action='client.error' order by id desc limit 20;"

# 按页面统计错误数
sqlite3 data/app.db "select target_id, count(*) from audit_log
  where action='client.error' group by target_id order by 2 desc;"

# 按 digest 关联服务端日志
journalctl -u fun-read-play | grep '<digest>'
```

浏览器侧：错误边界会显示「错误编号 xxx」（即 digest），用户报错时报这个编号即可定位。

## 指标（预留）

MVP 未暴露 `/metrics`。未来接入方式：

1. 新增 `src/app/api/metrics/route.ts`，输出 Prometheus 文本格式
2. 数据源：`logger` 的环形缓冲、`cache.stats()`、`db` 查询计数
3. 建议指标：`http_requests_total{route,status}`、`http_request_duration_ms`、`db_query_duration_ms`、`cache_hit_ratio`

## 告警（预留）

| 规则 | 条件 | 动作 |
|---|---|---|
| 服务不可用 | readiness 连续 3 次失败 | 企业微信/邮件 |
| 错误率 | 5xx 占比 >1% 持续 5 分钟 | 同上 |
| 慢请求 | p95 > 1s 持续 10 分钟 | 同上 |
| 磁盘 | 使用率 >85% | 同上 |
| 审计异常 | `admin.login_failed` 10 分钟内 >5 次 | 同上 |

## 排查手册

| 现象 | 先看什么 |
|---|---|
| 页面 500 | `grep '"level":"error"' \| tail`，按 requestId 串联 |
| 接口慢 | `grep '"msg":"slow request"'`，看 route 与 durationMs |
| 数据库问题 | `curl '?deep=1'`，看 `checks.db.latencyMs` 与 error |
| 积分异常 | 查 `points_ledger` 的 `UNIQUE` 冲突；看 `refId` 是否重复 |
| 内容缺失 | `curl /api/v1/books/{id}/verify`，看 `missingChapters` |
| 前端白屏 | 浏览器 Network 找 `client-error` 请求，拿 digest 查日志 |
