# ADR-003 用 node:sqlite 而非 Prisma/Drizzle

状态：已采纳　日期：2026-12-12

## 背景

要求「数据库迁移机制，禁止手改生产库」。常见选择是 Prisma 或 Drizzle。

## 选项

| 方案 | 优点 | 缺点 |
|---|---|---|
| Prisma | 生态成熟、迁移工具完善 | 需下载引擎二进制（~15MB）、生成客户端，部署环境易失败 |
| Drizzle + better-sqlite3 | 类型好、轻 | better-sqlite3 需原生编译，Node 24 需匹配工具链 |
| **Node 24 内置 `node:sqlite`** | 零依赖、无二进制、启动快 | 无 ORM，需手写 SQL |

## 决定

用 `node:sqlite` + **自建迁移执行器**：
- 迁移文件：`src/lib/db/migrations/NNN_name.sql`，按名排序执行
- 已执行版本记入 `schema_migrations` 表，重复执行跳过
- 禁止修改已合并的迁移；冲突由 Backend Owner 合并

## 为什么不是「没有迁移机制」

迁移机制的核心是**版本化 + 幂等 + 可追溯**，与是否用 ORM 无关。当前实现三者都满足，CI 每次构建前执行 `npm run db:migrate` 验证。

## 后果

- 需要手写 SQL，但模型简单（7 张表），可接受
- 换 Postgres 时替换 `src/lib/db/index.ts` 的实现（已抽出 `StorageAdapter` 接口）
- 已验证：Node 24 内置模块可直接用，迁移与导入各 1 次通过
