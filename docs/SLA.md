# 服务等级与运维手册

## 服务等级目标（SLO）

**这是个人维护的非商业项目，SLO 是自我约束，不是对用户的承诺。**

| 指标 | 目标 | 测量方式 |
|---|---|---|
| 可用性 | 99%（月停机 ≤ 7.2 小时） | 外部探测 `/api/v1/health` 每分钟 |
| 响应时间 p95 | < 500 ms | `frp_http_request_duration_ms` |
| 错误率 | < 1% | `frp_http_requests_total{status=~"5.."}` |
| 数据丢失 | 最多 1 天（备份周期） | 备份时间戳 |
| 恢复时间（RTO） | < 30 分钟 | 演练记录 |

## 日常巡检

### 每日（5 分钟）

```bash
# 1. 服务状态
systemctl is-active fun-read-play

# 2. 健康检查
curl -s 'http://127.0.0.1:3000/api/v1/health?deep=1'

# 3. 昨天的错误日志
journalctl -u fun-read-play --since yesterday | grep -c '"level":"error"'

# 4. 备份是否成功
ls -lt backups/ | head -3
```

### 每周（15 分钟）

```bash
# 1. 磁盘
df -h /

# 2. 慢请求分布
journalctl -u fun-read-play --since '7 days ago' | grep '"msg":"slow request"' | wc -l

# 3. 限流触发情况
curl -s http://127.0.0.1:3000/api/metrics | grep rate_limited

# 4. 依赖安全
npm audit --omit=dev --registry=https://registry.npmjs.org
```

### 每月

```bash
# 1. 恢复演练（在测试库上）
npm run db:backup
# 按 docs/BACKUP.md 的演练步骤走一遍

# 2. 依赖升级评估
npm outdated

# 3. 日志与备份体积
du -sh /var/log/journal backups/
```

## 故障处理流程

```
发现问题
  ├─ 服务挂了 → systemctl status / journalctl -n 100 → 按 ROLLBACK.md 回滚
  ├─ 数据错了 → npm run db:restore <最近备份> → 重启 → 校验
  ├─ 慢了     → 看 /api/metrics 的 p95 → 看慢请求日志的 route 分布
  ├─ 被刷了   → 看 rate_limited 指标 → 调低阈值或封 IP
  └─ 磁盘满   → 清日志/备份 → 加盘
```

### 常见问题速查

| 现象 | 可能原因 | 处理 |
|---|---|---|
| 502/503 | 进程挂了 | `systemctl restart` |
| 页面 500 | 代码 bug 或 DB 锁 | 看日志 requestId 串联 |
| 数据读不到 | DB 文件损坏 | 从备份恢复 |
| 登录失败 | 账号被锁（5 次失败） | 等 10 分钟或清 `login_attempts` |
| 所有请求 429 | 限流阈值太低 | 调 `RATE_LIMIT_MAX` |
| 静态资源 404 | 构建产物缺失 | `npm run build` |

## 联系方式

单维护者项目，通过仓库 Issue 反馈。安全问题上报告，见 `SECURITY.md`。

## 未做的事

- 无 7×24 值守（个人项目，响应时间以「天」计）
- 无多地域容灾
- 无自动扩缩容
