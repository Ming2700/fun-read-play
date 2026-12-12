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

## 权衡

不强制 approve 意味着「审查」是流程自律而非平台强制。补偿手段：

- 作者不得在无审查记录的情况下合并（见 CONTRIBUTING 合并条件）
- 高风险变更（架构/安全/内容）要求对应角色在 PR 评论中明确批准
- CI 门禁是硬约束，无法绕过（除 admin 强推，历史会留痕）

## 若将来升级 Pro

要求 approve 只需在分支保护里打开 `required_pull_request_reviews`，无需改代码：

```bash
gh api -X PUT repos/<owner>/<repo>/branches/main/protection \
  -F 'required_pull_request_reviews[required_approving_review_count]=1'
```
