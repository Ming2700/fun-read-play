#!/usr/bin/env bash
# 从备份恢复数据库
#
# 用法：
#   bash scripts/restore.sh backups/app-2026-12-12_150000.db
#
# 安全措施：
# 1. 恢复前先把当前库另存为 .before-restore
# 2. 校验备份可打开
# 3. 恢复后提示重启服务
set -euo pipefail

SRC="${1:-}"
APP_DIR="${APP_DIR:-$(pwd)}"
DB="${DATABASE_FILE:-$APP_DIR/data/app.db}"

if [ -z "$SRC" ] || [ ! -f "$SRC" ]; then
  echo "用法: bash scripts/restore.sh <备份文件路径>" >&2
  exit 1
fi

# 校验备份
TABLES=$(node -e "
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(process.argv[1], { readOnly: true });
  console.log(db.prepare(\"SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table'\").get().n);
  db.close();
" "$SRC")

if [ "$TABLES" -lt 5 ]; then
  echo "[restore] 备份校验失败：只有 $TABLES 张表" >&2
  exit 1
fi

if [ -f "$DB" ]; then
  BAK="$DB.before-restore-$(date +%s)"
  cp "$DB" "$BAK"
  echo "[restore] 当前库已另存: $BAK"
fi

cp "$SRC" "$DB"
rm -f "$DB-wal" "$DB-shm"

echo "[restore] 已恢复 $SRC -> $DB ($TABLES 张表)"
echo "[restore] 请重启服务：systemctl restart fun-read-play"
echo "[restore] 然后验证：curl 'http://127.0.0.1:3000/api/v1/health?deep=1'"
