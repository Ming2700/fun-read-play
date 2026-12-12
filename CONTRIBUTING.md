# 贡献指南

## 分支模型

Trunk-based + 短生命周期功能分支。`main` 是唯一长期分支，任何变更都经过 PR。

```
main ──┬── feat/12-game-registry ──► PR ──squash──► main
       └── fix/31-snake-wall ──────► PR ──squash──► main
```

| 前缀 | 用途 | 示例 |
|---|---|---|
| `feat/<issue>-<slug>` | 新功能 | `feat/12-game-registry` |
| `fix/<issue>-<slug>` | 修复 | `fix/31-snake-wall` |
| `docs/<slug>` | 文档 | `docs/api-contract` |
| `test/<slug>` | 测试 | `test/ledger-idempotency` |
| `content/<slug>` | 内容 | `content/xiyouji` |
| `security/<slug>` | 安全 | `security/csp-headers` |
| `chore/<slug>` | 构建/依赖 | `chore/ci` |

分支存活不超过 2 天；超过需在任务板说明原因并拆分。

## 提交规范

```
<type>(<scope>): <subject>
```

`type` 取 `feat|fix|docs|test|chore|refactor|security|content`。一条提交只做一件事。

## 工作流

```bash
git switch -c feat/12-game-registry origin/main
# 小步提交
git commit -m "feat(games): 增加游戏元数据注册表"
git push -u origin feat/12-game-registry
gh pr create --fill --draft     # 尽早开 Draft
```

自测清单（PR 前必跑）：

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

## 合并条件

1. CI 全绿（lint / typecheck / test / content verify / build / audit）
2. 至少一名非作者 Reviewer 批准
3. 涉及架构 / 安全 / 内容时，对应角色批准
4. PR 模板填写完整，含测试与回滚说明
5. 已 rebase 到最新 `main` 并重跑 CI
6. 未完成的功能默认由 feature flag 关闭

## 共享文件

`package.json`、lockfile、路由表、注册表入口、迁移目录、CI 配置、文档索引由 CODEOWNERS 指定归属，改动前先与 Owner 对齐，避免并行冲突。

## 数据库迁移

- 文件名 `NNN_name.sql`，递增编号，**已合并的迁移不再修改**
- 所有结构变更走迁移，禁止手改线上库
- 冲突时由 Backend Owner 合并或重排
