# 告警

## 指标端点

```bash
curl -s http://127.0.0.1:3000/api/metrics
```

生产环境建议配置 `METRICS_TOKEN`，抓取时带上：

```yaml
# Prometheus 配置
scrape_configs:
  - job_name: fun-read-play
    metrics_path: /api/metrics
    static_configs:
      - targets: ['127.0.0.1:3000']
    params:
      token: ['<METRICS_TOKEN>']
```

## 可用指标

| 指标 | 类型 | 标签 | 用途 |
|---|---|---|---|
| `frp_http_requests_total` | counter | route, status | 请求量与错误率 |
| `frp_http_request_duration_ms` | histogram | route | 延迟分布 |
| `frp_rate_limited_total` | counter | action | 限流触发次数 |
| `frp_db_queries_total` | counter | op | 数据库查询量 |
| `frp_cache_size` | gauge | — | 缓存条目数 |
| `frp_cache_hit_rate` | gauge | — | 缓存命中率 |
| `frp_books_total` | gauge | — | 书籍数 |
| `frp_chapters_total` | gauge | — | 章节数 |
| `frp_users_total` | gauge | — | 注册用户 |
| `frp_readers_total` | gauge | — | 匿名读者 |

## 告警规则

### Prometheus 规则文件

```yaml
groups:
  - name: fun-read-play
    rules:
      - alert: ServiceDown
        expr: up{job="fun-read-play"} == 0
        for: 2m
        labels: { severity: critical }
        annotations:
          summary: 服务不可用
          description: 已连续 2 分钟无法抓取指标

      - alert: HighErrorRate
        expr: |
          sum(rate(frp_http_requests_total{status=~"5.."}[5m]))
          / sum(rate(frp_http_requests_total[5m])) > 0.01
        for: 5m
        labels: { severity: critical }
        annotations:
          summary: 5xx 错误率超过 1%

      - alert: SlowRequests
        expr: |
          histogram_quantile(0.95,
            sum(rate(frp_http_request_duration_ms_bucket[5m])) by (le)
          ) > 1000
        for: 10m
        labels: { severity: warning }
        annotations:
          summary: p95 延迟超过 1 秒

      - alert: RateLimitStorm
        expr: rate(frp_rate_limited_total[5m]) > 10
        for: 5m
        labels: { severity: warning }
        annotations:
          summary: 限流频繁触发，可能被刷或有攻击

      - alert: CacheHitRateLow
        expr: frp_cache_hit_rate < 0.3
        for: 15m
        labels: { severity: info }
        annotations:
          summary: 缓存命中率低于 30%

      - alert: DiskSpaceLow
        expr: (node_filesystem_avail_bytes / node_filesystem_size_bytes) < 0.15
        for: 10m
        labels: { severity: critical }
        annotations:
          summary: 磁盘可用空间低于 15%
```

## 通知通道（接口预留）

MVP 未实现真实发送。接口定义在 `src/lib/notify.ts`：

```ts
interface Notifier {
  send(n: Notification): Promise<{ ok: boolean; error?: string }>;
}
```

接入企业微信只需实现该接口：

```ts
export const wecomNotifier: Notifier = {
  async send(n) {
    const res = await fetch(process.env.WECOM_WEBHOOK!, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        msgtype: 'text',
        text: { content: `[${n.title}]\n${n.body}` }
      })
    });
    return { ok: res.ok };
  }
};
```

## 告警分级与响应

| 级别 | 响应时限 | 处理方式 |
|---|---|---|
| critical | 15 分钟内 | 立即排查，必要时回滚 |
| warning | 1 小时内 | 当天处理，记录待办 |
| info | 下次迭代 | 评估是否需要优化 |

## 排查入口

| 告警 | 先看 |
|---|---|
| ServiceDown | `systemctl status` + `journalctl -u fun-read-play -n 100` |
| HighErrorRate | `grep '"level":"error"' \| tail`，按 requestId 串联 |
| SlowRequests | 日志里 `"msg":"slow request"` 的 route 分布 |
| RateLimitStorm | 日志里 `"msg":"rate limited"` 的 key 分布 |
| CacheHitRateLow | `?deep=1` 健康检查的 cache 字段 |
