#!/usr/bin/env bash
#
# E2E 前置脚本：迁移 → 导入内容 → 生产构建 → 启动
#
# 由 playwright.config.ts 的 webServer.command 调用：
#   command: 'bash scripts/e2e-prepare.sh'
# 端口与数据库通过 webServer.env 注入（PORT、DATABASE_FILE）。
#
# 手动复现同样的环境：
#   PORT=3100 DATABASE_FILE=./data/e2e.db bash scripts/e2e-prepare.sh
#
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

PORT="${PORT:-3100}"
export DATABASE_FILE="${DATABASE_FILE:-./data/e2e.db}"

echo "[e2e] 数据库文件: ${DATABASE_FILE}"
echo "[e2e] 启动端口: ${PORT}"

# 幂等：可重复执行
npm run db:migrate
npm run db:seed

npm run build

# next start 会读取 PORT 环境变量；显式传 -p 保证一致
exec npm start -- -p "${PORT}"
