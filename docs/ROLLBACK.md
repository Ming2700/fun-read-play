# 灰度与回滚

## 回滚的四个层级

按影响面从小到大：

| 层级 | 手段 | 耗时 | 适用 |
|---|---|---|---|
| 1. 开关 | 关闭 feature flag | 秒级 | 新功能有问题 |
| 2. 代码 | 部署上一个 tag | 1–2 分钟 | 代码 bug |
| 3. 数据 | 从备份恢复 | < 1 分钟 | 数据损坏 |
| 4. 整体 | 换机器 / 换库 | 10 分钟+ | 灾难 |

## 1. 开关回滚（优先）

三个功能都有 flag，默认关闭：

```bash
# .env
NEXT_PUBLIC_FEATURE_FLAGS=          # 全部关闭
# 或只关某一个
NEXT_PUBLIC_FEATURE_FLAGS=leaderboard
```

限流可独立关闭：

```bash
RATE_LIMIT_ENABLED=off
```

改完重启服务即可，**不需要重新构建**（环境变量在运行时读取）。

## 2. 代码回滚

```bash
# 查看可用版本
git tag -l | sort -V

# 回滚到上一个稳定版
cd /opt/fun-read-play
git fetch --tags
git checkout v0.9.0
npm ci --omit=dev
npm run build
systemctl restart fun-read-play

# 验证
curl -s 'http://127.0.0.1:3000/api/v1/health?deep=1'
```

**注意**：如果新版本包含数据库迁移，回滚代码后迁移仍在库里。见下节。

## 3. 数据回滚

```bash
# 备份当前（留证据）
npm run db:backup

# 从指定备份恢复
npm run db:restore backups/app-2026-12-12_040000.db

systemctl restart fun-read-play
curl -s 'http://127.0.0.1:3000/api/v1/health?deep=1'
```

## 数据库迁移的回滚

**原则：迁移只前进，不后退。**

| 场景 | 处理 |
|---|---|
| 新迁移只加表/加列 | 代码回滚即可，多余的表/列不影响旧代码 |
| 新迁移改了列类型或删了列 | **必须**用备份恢复，不能只回滚代码 |
| 新迁移删了数据 | 用备份恢复 |

当前 9 个迁移全是「加表 / 加索引 / 加列」，**没有破坏性变更**，所以代码回滚是安全的。

若将来需要破坏性迁移：

1. 先备份
2. 写「向前兼容」的迁移（先加新列，双写，再切读，最后删旧列）
3. 分多个版本发布，每个版本都可独立回滚

## 灰度策略

MVP 是单实例，没有真正的灰度。若将来多实例：

1. **按实例灰度**：先给 1 台实例部署新版，观察 30 分钟
2. **按用户灰度**：用 `reader_id` 哈希取模，先放 10% 流量
3. **按功能灰度**：新功能一律 flag 控制，先内部开、再小范围、再全量

## 回滚检查清单

```bash
# 1. 服务起来了吗
systemctl is-active fun-read-play

# 2. 数据库通吗
curl -s 'http://127.0.0.1:3000/api/v1/health?deep=1' | grep -o '"ok":true'

# 3. 内容完整吗
curl -s http://127.0.0.1:3000/api/v1/books/xiyouji/verify | grep -o '"consistent":true'

# 4. 页面能开吗
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/

# 5. 有异常日志吗
journalctl -u fun-read-play --since '5 min ago' | grep '"level":"error"' | tail
```

## 已知限制

- **无自动化回滚**：需要人工执行上述命令
- **无蓝绿部署**：单实例，回滚期间有短暂不可用（约 5–10 秒）
- **无版本健康对比**：回滚后只能靠健康检查与日志判断，没有指标对比
