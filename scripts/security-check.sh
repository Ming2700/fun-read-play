#!/usr/bin/env bash
# 安全与依赖定期巡检
#
# 用法：bash scripts/security-check.sh
# 退出码：0 全部通过；非 0 有问题
set -uo pipefail
FAIL=0

echo "=== 1. 依赖审计（生产依赖）==="
# 本地镜像源可能不支持 audit 接口，固定用官方源
if npm_config_registry=https://registry.npmjs.org node scripts/audit-gate.mjs >/tmp/audit.log 2>&1; then
  echo "✅ 通过"
else
  echo "❌ 有漏洞"
  tail -20 /tmp/audit.log
  FAIL=1
fi

echo
echo "=== 2. Secret 扫描 ==="
if bash scripts/secret-scan.sh >/tmp/secret.log 2>&1; then
  echo "✅ 通过"
else
  echo "❌ 发现疑似密钥"
  tail -10 /tmp/secret.log
  FAIL=1
fi

echo
echo "=== 3. 无障碍静态检查 ==="
if node scripts/a11y-audit.mjs >/tmp/a11y.log 2>&1; then
  echo "✅ 通过"
else
  echo "❌ 有问题"
  tail -10 /tmp/a11y.log
  FAIL=1
fi

echo
echo "=== 4. 内容完整性 ==="
if npm run content:verify >/tmp/content.log 2>&1; then
  echo "✅ 通过"
else
  echo "❌ 内容有问题"
  tail -10 /tmp/content.log
  FAIL=1
fi

echo
echo "=== 5. .env 是否被误提交 ==="
if git ls-files | grep -qE '^\.env$'; then
  echo "❌ .env 已被提交到仓库"
  FAIL=1
else
  echo "✅ .env 未入库"
fi

echo
echo "=== 6. 数据库文件是否在仓库 ==="
if git ls-files | grep -qE '^data/.*\.db'; then
  echo "❌ 数据库文件被提交"
  FAIL=1
else
  echo "✅ 数据库未入库"
fi

echo
echo "=== 7. 敏感配置项检查 ==="
for key in METRICS_TOKEN ADMIN_PASSWORD; do
  if grep -q "^${key}=.\+" .env 2>/dev/null; then
    echo "  ${key}: 已配置（值不显示）"
  else
    echo "  ${key}: 未配置或为空"
  fi
done

echo
if [ "$FAIL" -eq 0 ]; then
  echo "✅ 安全巡检全部通过"
  exit 0
else
  echo "❌ 安全巡检发现问题"
  exit 1
fi
