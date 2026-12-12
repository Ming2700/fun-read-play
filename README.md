# Fun Read Play

小游戏 + 公版古典小说阅读站。玩一局，读一章。

- **游戏**：2048、贪吃蛇、记忆翻牌 —— 原创实现，支持键盘与触屏，最高分本地保存
- **阅读**：《西游记》100 回、《三国演义》120 回，均为公有领域全文，逐回可读
- **联动**：读完一章得积分，玩一局解锁成就；积分采用账本式记录，可追溯

技术栈：Next.js 14 · React 18 · TypeScript · Tailwind CSS · SQLite（Node 内置 `node:sqlite`）· Vitest · GitHub Actions

## 快速开始

```bash
# 1. 依赖（Node >= 22.5，需要内置 node:sqlite）
npm install

# 2. 配置
cp .env.example .env

# 3. 建库 + 导入公版书（约 130 万字，首次约 3 秒）
npm run db:migrate
npm run db:seed

# 4. 启动
npm run dev          # http://localhost:3000
```

生产模式：

```bash
npm run build && npm start
```

## 常用命令

| 命令 | 作用 |
|---|---|
| `npm run dev` | 开发服务器 |
| `npm run build` | 生产构建 |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript 严格检查 |
| `npm test` | Vitest 单元测试 |
| `npm run test:e2e` | Playwright E2E（主链路：首页 → 游戏 → 阅读 → 积分） |
| `npm run test:e2e:ui` | Playwright UI 模式（调试用） |
| `npm run db:migrate` | 执行迁移（幂等） |
| `npm run db:seed` | 导入书籍内容（幂等，含完整性校验） |
| `npm run content:verify` | 检查章节数、缺失章节、字数一致性 |
| `npm run perf:baseline` | 测量构建体积与接口耗时（对比 docs/PERF_BASELINE.md） |
| `npm run load:test` | 轻量压测（RPS / p50 / p95 / p99，见 docs/CAPACITY.md） |
| `npm run secret:scan` | 本地 gitleaks 扫描（无 gitleaks 时提示安装并跳过） |

## 目录

```
src/
├─ app/                     Next.js App Router（页面 + /api/v1）
├─ modules/
│  ├─ games/                游戏：元数据、注册表、纯逻辑、组件
│  ├─ reading/              阅读：类型、仓储、内容源适配器
│  ├─ points/               积分账本（只追加）
│  ├─ achievements/         成就规则注册表
│  ├─ users/                匿名身份（登录预留）
│  └─ admin/                管理后台扩展点（README 说明，不建空壳）
├─ lib/                     db / events / analytics / flags / http / validation
└─ components/              页面组件（游戏宿主、阅读器、导航）
content/books/              公版书籍 JSON（含来源与校验信息）
scripts/                    迁移、导入、内容校验
docs/                       PRD、架构、契约、ADR、扩展点、任务板
```

## 文档索引

| 文档 | 内容 |
|---|---|
| [docs/PRD.md](docs/PRD.md) | 产品需求、用户故事、验收标准 |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 架构、数据模型、事件、扩展点 |
| [docs/API.md](docs/API.md) | `/api/v1` 接口契约 |
| [docs/EXTENSIBILITY.md](docs/EXTENSIBILITY.md) | 怎么加游戏 / 内容源 / 成就 / 页面 |
| [docs/CONTENT_SOURCES.md](docs/CONTENT_SOURCES.md) | 小说来源、许可证、完整性记录 |
| [docs/ASSET_SOURCES.md](docs/ASSET_SOURCES.md) | 素材来源（全部原创或纯 CSS/emoji） |
| [docs/ROADMAP.md](docs/ROADMAP.md) | 未来功能占位 |
| [docs/TASKS.md](docs/TASKS.md) | 任务板、所有权矩阵、合并队列 |
| [docs/ADR/](docs/ADR/) | 架构决策记录 |
| [docs/DEPLOY.md](docs/DEPLOY.md) | 部署、备份、回滚 |
| [CONTRIBUTING.md](CONTRIBUTING.md) | 分支模型、提交规范、PR 流程 |
| [SECURITY.md](SECURITY.md) | 安全策略与报告方式 |

## 运维与排查

```bash
# 健康检查：存活（不查库）
curl -s http://localhost:3000/api/v1/health
# 就绪（查库，失败 503）
curl -s 'http://localhost:3000/api/v1/health?deep=1'

# 看日志（JSON 单行）
journalctl -u fun-read-play -f | jq -r '.level + " " + .msg'
# 只看错误
journalctl -u fun-read-play | grep '"level":"error"' | tail

# 慢请求
journalctl -u fun-read-play | grep '"msg":"slow request"' | tail

# 审计记录
sqlite3 data/app.db "select action,actor,result,created_at from audit_log order by id desc limit 10"
```

日志字段、脱敏规则、排查手册见 [docs/OBSERVABILITY.md](docs/OBSERVABILITY.md)。

## 文档索引补充

| 文档 | 内容 |
|---|---|
| [docs/MODULES.md](docs/MODULES.md) | 每个模块的职责/依赖/Owner/测试位置 |
| [docs/OBSERVABILITY.md](docs/OBSERVABILITY.md) | 日志规范、错误码、健康检查、排查手册 |
| [docs/CONFIGURATION.md](docs/CONFIGURATION.md) | 环境变量、敏感隔离、feature flag |
| [docs/DATA.md](docs/DATA.md) | 数据模型、迁移、备份恢复、保留策略 |
| [docs/SYSTEM_GAPS.md](docs/SYSTEM_GAPS.md) | 能力缺口审计 |
| [docs/BACKLOG.md](docs/BACKLOG.md) | 待办清单（四分类） |
| [docs/SYSTEM_REPORT.md](docs/SYSTEM_REPORT.md) | 本迭代系统补齐报告 |

## 内容合规

站内两本书均为**公有领域**作品，作者逝世远超版权保护期：

| 书 | 作者 | 朝代 | 章节 | 字数 |
|---|---|---|---|---|
| 西游记 | 吴承恩 | 明 | 100 回 | 723,527 |
| 三国演义 | 罗贯中 | 元末明初 | 120 回 | 594,453 |

来源、获取方式、校验值逐条记录在 [docs/CONTENT_SOURCES.md](docs/CONTENT_SOURCES.md)。每本书都可在线复查完整性：

```bash
curl http://localhost:3000/api/v1/books/xiyouji/verify
```

## 许可

代码 [MIT](LICENSE)。小说文本为公有领域。素材全部原创（CSS 绘制 + 系统 emoji），无第三方受版权保护资产。
