# 数据

## 模型

```
books(id, title, author, dynasty, description, source_json, chapter_count, char_count)
chapters(book_id, idx, title, content, char_count)          PK(book_id, idx)
readers(id, created_at, last_seen_at)                       匿名身份
reading_progress(reader_id, book_id, chapter_idx, percent)  PK(reader_id, book_id)
game_scores(id, reader_id, game_id, score, meta_json, created_at)
points_ledger(id, reader_id, delta, reason, ref_type, ref_id, created_at)
   UNIQUE(reader_id, reason, ref_type, ref_id)              ← 幂等地基
achievements_unlocked(reader_id, achievement_id, unlocked_at)
audit_log(id, action, actor, target_type, target_id, result, detail_json, request_id, created_at)
schema_migrations(version, applied_at)
```

索引：`game_scores(reader_id, game_id)`、`game_scores(game_id, score DESC)`、
`points_ledger(reader_id)`、`audit_log(action, created_at DESC)`、`audit_log(actor, created_at DESC)`。

## 迁移策略

1. 文件：`src/lib/db/migrations/NNN_name.sql`，编号递增
2. 执行：`npm run db:migrate`，按文件名排序，已应用的记入 `schema_migrations` 后跳过
3. **禁止修改已合并的迁移**——改结构就加新文件
4. CI 每次构建前跑一次 migrate，验证语法与幂等
5. 冲突处理：多人同时加迁移时由 Backend Owner 统一重排编号

## 种子数据

`npm run db:seed` 从 `content/books/*.json` 导入，幂等（先删后插）。

导入前校验：章节数一致、序号连续、字数偏差 ≤50，任一不符直接失败。

## 数据校验

三层：

| 层 | 位置 | 检查 |
|---|---|---|
| 导入时 | `scripts/seed.ts` | 章节数/序号/字数 |
| CI 门禁 | `scripts/verify-content.ts` | 上述 + 来源字段 + sha256 + 与库内交叉比对 |
| 在线 | `GET /api/v1/books/:id/verify` | `missingChapters`、`consistent` |

## 备份与恢复

```bash
# 在线安全备份（SQLite .backup 不锁库）
sqlite3 data/app.db ".backup '/var/backups/frp-$(date +%F).db'"

# 恢复
systemctl stop fun-read-play
cp /var/backups/frp-2026-12-12.db data/app.db
systemctl start fun-read-play
```

建议 cron 每日 04:00，保留 7 天。**恢复后必须跑一次 `?deep=1` 健康检查。**

## 软删除

MVP **全部硬删除**，无 `deleted_at` 字段。理由：

- 当前只有管理员可删内容，误删风险低
- 匿名读者数据可随时重建

未来若需要软删除：给 `books` / `chapters` 加 `deleted_at timestamptz`，查询统一加 `WHERE deleted_at IS NULL`，由 repository 层统一封装。

## 数据保留

| 数据 | 保留 | 说明 |
|---|---|---|
| `audit_log` | 永久 | 合规留痕，只追加 |
| `points_ledger` | 永久 | 账本，只追加 |
| `game_scores` | 永久 | 可归档 |
| `reading_progress` | 永久 | 单行覆盖更新 |
| `readers` | 永久 | 无个人信息 |

清理策略（未来）：`audit_log` 超过 1 年归档到冷存储；`game_scores` 超过 10 万行归档。
