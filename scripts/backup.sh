#!/usr/bin/env bash
# 数据库备份（SQLite 在线安全备份）+ 校验 + 轮转
#
# 用法：
#   bash scripts/backup.sh                    # 备份到 ./backups
#   BACKUP_DIR=/var/backups bash scripts/backup.sh
#   KEEP=14 bash scripts/backup.sh            # 保留 14 天
#
# 退出码：0 成功；非 0 失败（可用于告警）
set -euo pipefail

APP_DIR="${APP_DIR:-$(pwd)}"
DB="${DATABASE_FILE:-$APP_DIR/data/app.db}"
DIR="${BACKUP_DIR:-$APP_DIR/backups}"
KEEP="${KEEP:-7}"

if [ ! -f "$DB" ]; then
  echo "[backup] 数据库不存在: $DB" >&2
  exit 1
fi

mkdir -p "$DIR"
STAMP="$(date +%F_%H%M%S)"
OUT="$DIR/app-$STAMP.db"

# sqlite3 .backup 是在线安全备份（不锁库），WAL 模式下也正确
if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$DB" ".backup '$OUT'"
else
  # 无 sqlite3 CLI 时退回 Node（本项目已有 node:sqlite）
  node -e "
    const { DatabaseSync } = require('node:sqlite');
    const src = new DatabaseSync(process.argv[1], { readOnly: true });
    src.exec(\`VACUUM INTO '\${process.argv[2]}'\`);
    src.close();
  " "$DB" "$OUT"
fi

# 校验：能打开且表数 > 0
TABLES=$(node -e "
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(process.argv[1], { readOnly: true });
  const n = db.prepare(\"SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table'\").get().n;
  console.log(n);
  db.close();
" "$OUT")

if [ "$TABLES" -lt 5 ]; then
  echo "[backup] 校验失败：备份里只有 $TABLES 张表" >&2
  rm -f "$OUT"
  exit 1
fi

SIZE=$(du -h "$OUT" | cut -f1)
echo "[backup] $(date '+%F %T') 成功 $OUT ($SIZE, $TABLES 张表)"

# 轮转
find "$DIR" -name 'app-*.db' -mtime +"$KEEP" -delete
COUNT=$(find "$DIR" -name 'app-*.db' | wc -l)
echo "[backup] 现有备份 $COUNT 份（保留 ${KEEP} 天）"
