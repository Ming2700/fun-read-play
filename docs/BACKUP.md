# 备份与恢复

## 脚本

```bash
npm run db:backup      # 备份到 ./backups，保留 7 天
npm run db:restore <备份文件>   # 恢复
```

## 备份

`scripts/backup.sh` 做的事：

1. 用 SQLite `.backup`（在线安全，不锁库，WAL 模式正确）
2. 校验：能打开且表数 ≥ 5，否则删除并退出 1
3. 轮转：删除超过 `KEEP` 天（默认 7）的备份

环境变量：`BACKUP_DIR`、`DATABASE_FILE`、`KEEP`、`APP_DIR`。

### 定时任务

```bash
# crontab -e
0 4 * * * cd /opt/fun-read-play && DATABASE_FILE=./data/app.db npm run db:backup >> /var/log/frp-backup.log 2>&1
```

建议再加一条备份到异地（对象存储 / 另一台机器）：

```bash
30 4 * * * rclone copy /opt/fun-read-play/backups remote:frp-backups --max-age 24h
```

## 恢复

`scripts/restore.sh` 做的事：

1. 校验备份可打开且表数 ≥ 5
2. 把当前库另存为 `*.before-restore-<ts>`（留退路）
3. 覆盖目标库，清理 `-wal` / `-shm`
4. 提示重启服务

## 演练记录

**2026-12-12 首次演练**：

| 步骤 | 结果 |
|---|---|
| 备份 | 成功，4.1 MB，10 张表 |
| 故意破坏（删 sanguo 及其章节） | books 从 2 降到 1 |
| 执行恢复 | 成功，自动留存 `before-restore` 副本 |
| 校验 | books 回到 2，chapters 220（完整） |

**结论**：备份与恢复链路可用，数据可完整找回。

**注意**：恢复后需重启服务（SQLite 连接持有旧文件句柄）。

## 恢复后检查清单

```bash
# 1. 服务健康
curl -s 'http://127.0.0.1:3000/api/v1/health?deep=1'

# 2. 内容完整性
curl -s http://127.0.0.1:3000/api/v1/books/xiyouji/verify
curl -s http://127.0.0.1:3000/api/v1/books/sanguo/verify

# 3. 关键表行数
node -e "const{DatabaseSync}=require('node:sqlite');const d=new DatabaseSync('./data/app.db');
for(const t of ['books','chapters','users','readers','points_ledger']){
  console.log(t, d.prepare(\`SELECT COUNT(*) AS n FROM \${t}\`).get().n);
}"

# 4. 抽查一个页面
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/read/xiyouji/1
```

## 未做的事

- **未做异地备份自动化**（需对象存储凭证）
- **未做恢复时间目标（RTO）测量**（当前库 4 MB，恢复 < 1 秒；数据量上去后需重测）
- **未做增量备份**（全量 4 MB 可接受，数据量大后考虑）
