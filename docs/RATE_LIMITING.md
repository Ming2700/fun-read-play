# 限流

两层：反代层挡洪水，应用层按动作细分。

## 应用层（已实现）

`src/lib/rate-limit.ts`，滑动窗口计数，单实例内存。

### 配置

| 变量 | 默认 | 说明 |
|---|---|---|
| `RATE_LIMIT_ENABLED` | `on` | `off` 关闭全部限流 |
| `RATE_LIMIT_WINDOW_MS` | `60000` | 窗口长度 |
| `RATE_LIMIT_MAX` | `60` | 读接口每窗口上限 |
| `RATE_LIMIT_WRITE_MAX` | `20` | 写接口每窗口上限 |

### 已接入的接口

| 接口 | 类型 | key |
|---|---|---|
| `POST /api/v1/auth/login` | write | `ip:<ip>:login` |
| `POST /api/v1/auth/register` | write | `ip:<ip>:register` |
| `POST /api/v1/scores` | write | `ip:<ip>:scores` |
| `POST /api/v1/progress` | write | `ip:<ip>:progress` |
| `POST /api/v1/feedback` | write | `ip:<ip>:feedback` |
| `GET /api/v1/search` | read | `ip:<ip>:search` |
| `GET /api/v1/health` | **不限流** | — |

超限返回 `429` + `rate_limited` 错误码 + `retry-after` 头。

### 已知限制

**单实例内存**：多实例部署时各实例独立计数，实际阈值 = 配置值 × 实例数。
要精确全局限流需换 Redis（实现同一 `check()` 接口，见 EXTENSIBILITY.md）。

## 反代层（建议配置）

### nginx

```nginx
# http 块
limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
limit_req_zone $binary_remote_addr zone=write:10m rate=2r/s;
limit_req_status 429;

# server 块
location /api/ {
    limit_req zone=api burst=20 nodelay;
    proxy_pass http://127.0.0.1:3000;
}

location ~ ^/api/v1/(auth|scores|progress|feedback) {
    limit_req zone=write burst=5 nodelay;
    proxy_pass http://127.0.0.1:3000;
}
```

### Caddy

```
rate_limit {
    zone api {
        key {remote_host}
        events 60
        window 1m
    }
}
```

## 压测参考

用 `autocannon` 或 `ab` 验证阈值：

```bash
npx autocannon -c 50 -d 10 http://127.0.0.1:3000/api/v1/books
```

预期：超过 `RATE_LIMIT_MAX / window` 后开始返回 429。

## 防滥用补充

除频率限流外，业务层还有：

| 机制 | 位置 | 作用 |
|---|---|---|
| 分数上界校验 | `modules/games/score-guard.ts` | 拦截超界/超快分数 |
| 积分幂等 | `points_ledger` UNIQUE 约束 | 同一事件不重复给分 |
| 登录失败锁定 | `modules/auth/service.ts` | 5 次失败锁 10 分钟 |
| 搜索通配符转义 | `modules/reading/search.ts` | 防 `%` 全表扫描 |
| 审计日志 | `audit_log` | 敏感操作留痕 |
