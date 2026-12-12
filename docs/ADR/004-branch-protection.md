# ADR-004 分支保护与合并门禁

状态：已采纳（含平台限制说明）　日期：2026-12-12

## 背景

要求「main 受保护，禁止直接 push，CI 绿 + 审查通过才能合并」。

## 平台限制（实测）

私有免费仓库调用分支保护 API 返回：

```json
{"message":"Upgrade to GitHub Pro or make this repository public to enable this feature.","status":403}
```

即：**分支保护是付费功能**，或需要仓库公开。

## 决定

1. 仓库已转为 **public**，从而解锁分支保护
2. 启用如下规则：
   - 必须通过 PR 才能合入 main
   - 必须通过 CI 检查（lint/typecheck/test/content-verify/build + audit）
   - 禁止 force push、禁止删除 main
   - **不要求 approve**：项目由单人维护，GitHub 不允许自己 approve 自己的 PR，若强制会自锁
3. 审查以 PR 评论形式记录（含检查清单与结论），保留在 PR 时间线

### 实测确认（2026-12-12）

```bash
gh api repos/<owner>/<repo>/branches/main/protection --jq \
  '{checks:.required_status_checks.contexts, force_push:.allow_force_pushes.enabled}'
# => {"checks":["lint / typecheck / test / build","依赖审计"],"force_push":false}
```

强制项：通过 PR、两个 CI job 必须绿、strict（需基于最新 main）、禁 force push、禁删除。

## 权衡

不强制 approve 意味着「审查」是流程自律而非平台强制。补偿手段：

- 作者不得在无审查记录的情况下合并（见 CONTRIBUTING 合并条件）
- 高风险变更（架构/安全/内容）要求对应角色在 PR 评论中明确批准
- CI 门禁是硬约束，无法绕过（除 admin 强推，历史会留痕）

## 若将来升级 Pro（或有多人协作）

要求 approve 只需在分支保护里打开 `required_pull_request_reviews`，无需改代码。
注意用 `--input` 传 JSON，`-F 'a[b]=1'` 的嵌套写法在部分版本不可靠：

```bash
cat > /tmp/prot.json <<'JSON'
{
  "required_status_checks": {"strict": true, "contexts": ["lint / typecheck / test / build", "依赖审计"]},
  "enforce_admins": false,
  "required_pull_request_reviews": {"required_approving_review_count": 1},
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false
}
JSON
gh api -X PUT repos/<owner>/<repo>/branches/main/protection --input /tmp/prot.json
```

**前置条件**：至少两名有写权限的协作者，否则作者无法 approve 自己的 PR，会自锁。
