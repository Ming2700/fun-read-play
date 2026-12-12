#!/usr/bin/env bash
# 本地 Secret 扫描：与 CI 的 `secrets` job 共用 .gitleaks.toml
#
# - 未安装 gitleaks：打印安装方式并以 0 退出（不阻塞本地开发）
# - 已安装：扫描工作区（含未跟踪文件）+ 当前分支相对 main 的提交区间
#
# 用法：
#   npm run secret:scan          # 工作区 + main..HEAD
#   bash scripts/secret-scan.sh --staged   # 只扫暂存区（提交前快速自查）
#
# 注意：没有 [skip secret] 之类的绕过标签；唯一绕过途径是 PR 审查时人工确认误报。

set -uo pipefail

cd "$(dirname "$0")/.." || exit 1

CONFIG=".gitleaks.toml"

if [ ! -f "$CONFIG" ]; then
  echo "缺少 $CONFIG，无法执行 secret 扫描" >&2
  exit 2
fi

if ! command -v gitleaks >/dev/null 2>&1; then
  cat <<'EOF'
⚠️  未检测到 gitleaks，跳过本地 secret 扫描（不阻塞开发）。
    CI 的 `secrets` job 会强制执行同样的检查。

安装方式（任选其一）：
  brew install gitleaks
  go install github.com/gitleaks/gitleaks/v8@latest
  curl -sSfL https://github.com/gitleaks/gitleaks/releases/latest/download/gitleaks_linux_x64.tar.gz \
    | tar -xz -C /usr/local/bin gitleaks
EOF
  exit 0
fi

status=0

run_scan() {
  local label="$1"
  shift
  echo "▶ $label"
  if gitleaks "$@" --config "$CONFIG" --no-banner --redact; then
    echo "✅ $label 通过"
  else
    echo "❌ $label 命中疑似密钥（见上）" >&2
    status=1
  fi
}

if [ "${1:-}" = "--staged" ]; then
  # 8.30 起 --staged 只保留在 `gitleaks git` 子命令上；detect 是兼容别名
  run_scan "暂存区" git --staged
  exit "$status"
fi

# 1) 工作区：能抓到还没进入提交的新文件（--staged 之外的误放文件）
run_scan "工作区文件" dir .

# 2) 提交区间：本地 main..HEAD，避免全历史扫描命中旧提交
BASE="$(git merge-base origin/main HEAD 2>/dev/null || git merge-base main HEAD 2>/dev/null || true)"
if [ -n "$BASE" ] && [ "$BASE" != "$(git rev-parse HEAD 2>/dev/null)" ]; then
  run_scan "提交区间 ${BASE:0:8}..HEAD" detect --log-opts="${BASE}..HEAD"
elif [ -z "$BASE" ]; then
  echo "ℹ️  未找到 main 基线，跳过提交区间扫描"
else
  echo "ℹ️  当前分支尚未领先 main，跳过提交区间扫描"
fi

# 3) 兜底：当前 HEAD 的单个提交（新分支没有 main 基线时仍能覆盖本次改动）
if git rev-parse HEAD >/dev/null 2>&1; then
  if [ -z "$BASE" ] || [ "$BASE" = "$(git rev-parse HEAD 2>/dev/null)" ]; then
    run_scan "最近一次提交" detect --log-opts="HEAD~1..HEAD"
  fi
fi

if [ "$status" -ne 0 ]; then
  echo "" >&2
  echo "secret 扫描失败：删除/轮换密钥后重新提交。误报请走 PR 审查说明。" >&2
fi

exit "$status"
