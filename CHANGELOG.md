# 变更日志

格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [1.0.0] - 2026-12-12

### 新增（Phase 8 运维成熟）
- **Prometheus 指标**：零依赖实现 counter/gauge/histogram，10 个指标，
  \`GET /api/metrics\` 支持 token 保护；24 个路由全部标注 route 标签（#61）
- **告警规则**：6 条 Prometheus 规则（宕机/错误率/慢请求/限流风暴/缓存/磁盘）+
  企业微信通知接口示例 + 分级响应时限（#61）
- **备份恢复**：\`npm run db:backup\` / \`db:restore\`，在线安全备份 + 校验 + 轮转；
  **实跑演练通过**（删数据后完整找回）（#62）
- **回滚流程**：四层级（开关/代码/数据/整体）+ 迁移只前进原则 + 灰度策略（#62）
- **SLA 文档**：SLO 目标 + 日/周/月巡检命令 + 故障处理流程（#62）
- **安全巡检**：\`npm run security:check\` 7 项检查（#62）

### 全项目里程碑
**v1.0.0 = 八个阶段全部完成**。详见 \`docs/PROJECT_REPORT.md\`。

### 测试
431 个用例（新增 19 条）

## [0.9.0] - 2026-12-12

### 新增（Phase 7 体验升级）
- **设计系统**：Button（4 变体/3 尺寸/loading）、Card、Input/Field、Badge、三态组件；
  全部走 CSS 变量，统一 focus-visible 焦点环（#58）
- **暗色模式**：日间/暗色/跟随系统三态，localStorage 持久化，
  首屏内联脚本防白屏闪烁，与阅读器 sepia 互斥（#58）
- **三态组件**：Loading（role=status + aria-live）/ Empty（带引导）/ ErrorState（role=alert + 重试）/ SkeletonList（#58）
- **PWA**：manifest + Service Worker（API 不缓存、静态资源缓存优先、导航失败回离线页）+ 离线页（#58）
- **无障碍**：\`npm run a11y:audit\` 静态检查 5 类规则，首跑 18 处问题已全部修复至 0（#59）
- **i18n**：22 条词典，中英切换 UI，导航改用 \`t()\`（#59）

### 修复
- 无障碍审计脚本用行号当字符偏移导致 18 个误报，改为行切片后准确

### 测试
412 个用例（新增 19 条）

## [0.8.0] - 2026-12-12

### 新增（Phase 6 对外开放）
- **限流**：滑动窗口，按 IP + 动作分桶，读写不同阈值；6 个接口接入，
  超限 429 + retry-after；反代 nginx/Caddy 配置示例（#54）
- **隐私政策**：逐项列出收集/不收集/存储位置/日志脱敏/用户权利/Cookie（#55）
- **用户协议**：服务内容/使用规范/账号/版权/免责/变更/适用法律（#55）
- **数据导出**：9 类个人数据 JSON 下载，不含他人与系统数据（#55）
- **注销账号**：级联删 10 张表 + users + sessions；双重确认；审计不留内容（#55）
- **压测与容量**：零依赖压测脚本；实测 API 976 RPS / 页面 177 RPS（#56）

### 安全
- 导出断言不含 password
- 注销需 `confirm: true`，登录用户还需匹配用户名
- 限流可 `RATE_LIMIT_ENABLED=off` 一键关闭

### 测试
393 个用例（新增 16 条）

## [0.7.0] - 2026-12-12

### 新增（Phase 5 互动与运营）
- **排行榜**：单游戏榜 + 总分榜，每人取最高分；**分数反作弊**（理论上界 + 耗时下限，
  异常记录打 suspicious 标记并排除在榜外）（#48）
- **每日挑战**：日期种子确定性生成（无需定时任务），进度只升不降，完成发积分且幂等（#51）
- **全局搜索**：书/章节标题/公告三源，LIKE 通配符转义防注入（#49）
- **SEO**：动态 sitemap（含 220 章节）、robots（禁 /admin 与 /api）、Book/Article JSON-LD、
  书籍与章节页 OG meta（#50）
- **分享**：Web Share API 优先，降级复制链接（#50）
- **反馈**：用户提交（分类/可选联系方式）+ 管理端处理（状态/回复）（#52）

### 安全
- 分数校验：客户端上报不可信，超界与异常耗时均被标记
- 搜索：\`%\` \`_\` 转义，不会变成全表匹配
- 三个新功能均由 feature flag 控制（leaderboard / daily_challenge / comments）

### 测试
377 个用例（新增 43 条）

## [0.6.0] - 2026-12-12

### 新增（Phase 4 后台管理）
- **后台骨架**：\`/admin\` 侧栏布局 + 客户端权限守卫（非 admin 显示引导页）（#42）
- **仪表盘**：内容/用户/活跃度/运维四组共 11 项指标，近 7 天增量（#42）
- **内容管理**：书籍 CRUD（元数据），删除级联清章节并返回实际章节数（#43）
- **用户管理**：改角色、封禁（立即踢会话）、**防自锁**（不能改自己）（#44）
- **公告管理**：编辑/置顶/草稿↔发布切换（#45）
- **审计查询**：action 过滤 + 关键词搜索（#46）
- **配置视图**：Feature Flag 状态、环境变量表、安全限额；**敏感值不出服务端**（#46）

### 安全
- 后台 API 全部经 \`requirePermission\` 校验
- 封禁立即失效会话
- 配置接口只返回值存在性，有测试断言不泄露

### 测试
334 个用例（新增 30 条）

## [0.5.0] - 2026-12-12

### 新增（Phase 3 用户中心）
- **阅读历史**：\`GET /progress\` 改 JOIN 返回书名/章节名，/profile 展示进度条（#34）
- **游戏记录**：\`GET /scores\` 最近 20 局含游戏标题（#35）
- **收藏与书签**：两张表 + 仓储 + 6 个 API + UI（目录页收藏、阅读页加书签）（#36 #37）
- **通知中心**：站内信、未读计数、全部已读、删除；**成就解锁自动发通知**（#38）
- **公告**：列表/详情/置顶/草稿；发布需 \`content:write\`（#39）
- **设置页**：主题、字号、默认难度，保存到账号，换设备保留（#40）

### 设计一致
收藏/书签/通知/偏好全部以 \`reader_id\` 归属——匿名可用，登录后经 \`reader_bind\` 自动归属账号，**数据零迁移**。

### 测试
304 个用例（新增 55 条）

## [0.4.0] - 2026-12-12

### 新增（Phase 2 账号与权限）
- **账号体系**：users / sessions / reader_bind / login_attempts 四张表（#29）
- **密码安全**：Node 内置 scrypt（N=16384,r=8,p=1），参数随哈希存储可升级；
  `timingSafeEqual` 防时序攻击；强度校验（8 位 + 字母 + 数字）
- **注册/登录/登出/会话/绑定**：5 个 API（#30），身份走 `x-session-token` 头（无 Cookie → 无 CSRF）
- **登录限流**：5 次失败锁 10 分钟，用户名与 IP 双维度，成功即清零
- **RBAC**：guest/user/editor/admin 四级 + 9 个权限点；`requirePermission` 实时查库，
  降权与封禁立即生效（#31）
- **审计查询接口**：`GET /api/v1/admin/audit`（需 `audit:read`）
- **登录/注册页面** + 导航登录态（#32）
- **匿名进度迁移**：`reader_bind` 关联，历史数据不动，登录后自动绑定

### 安全
- 密码不落明文（有测试断言）
- 登录失败不区分「用户不存在」与「密码错」，避免用户枚举
- 封禁账号会话立即失效

### 测试
249 个用例（新增 42 条：auth 24 + auth-api 12 + rbac 6）

## [0.3.0] - 2026-12-12

### 新增（Phase 1 质量加固）
- **项目宪法**：VISION / PHASES / LIVING_ROADMAP / DONE / FEATURE_MATRIX /
  DEFINITION_OF_DONE / QUALITY_BASELINE / SELF_CHECK（#22）
- **章节缓存**：命中快 30–38 倍，`?deep=1` 暴露命中率，`CHAPTER_CACHE=off` 可回退（#25）
- **Playwright E2E**：9 条用例覆盖首页→游戏→阅读→积分主链路（#26）
- **Secret 扫描**：gitleaks 进 CI，PR 区间扫描，假密钥实测阻断（#27）
- **性能基线**：`npm run perf:baseline` 测量体积与耗时（#23）
- **前端错误落库**：`audit_log` action=`client.error`，可按页面统计（#24）

### 变更
- CI 新增 `e2e` 与 `secrets` 两个 job
- `.gitignore` 补 `playwright-report/`、`test-results/`

### 已知限制
- 章节缓存为进程内内存，多实例不共享，生产需换 Redis（已在文档标注）
- E2E 在无浏览器环境需 `E2E_CHROMIUM_PATH` 指定 Chrome

## [Unreleased]

### 计划中
- 缓存接入章节读取（接口已就绪）
- Playwright E2E smoke
- 全文搜索（FTS5）
- Secret 扫描进 CI

## [0.2.0] - 2026-12-12

### 新增（系统层，无业务变更）
- 结构化日志：单行 JSON、三层脱敏、requestId、慢请求 warn（13 测试）
- 统一错误码 9 个 + `guard` 全局兜底 + 前端错误边界 + 客户端上报（12 测试）
- 健康检查：liveness / readiness 双探针、版本号、DB 延迟（4 测试）
- 审计事件：`audit_log` 表，内容导入留痕（5 测试）
- 配置管理：zod 校验、启动 fail fast、敏感隔离（9 测试）
- 四个抽象接口：缓存（内存实现）、通知（noop）、任务（同步）、国际化（11 测试）
- 文档 7 份：MODULES / OBSERVABILITY / CONFIGURATION / DATA / SYSTEM_GAPS /
  BACKLOG / SYSTEM_REPORT，并更新 SECURITY / EXTENSIBILITY / ARCHITECTURE

### 变更
- `fail()` 支持传错误码自动映射 HTTP 状态与用户文案（旧调用兼容）
- 健康检查默认不查库，readiness 走 `?deep=1`
- 生产环境强制 `DATABASE_FILE`

### 修复
- 迁移测试改为动态断言，新增迁移不再需要改测试
- 清理 `src/lib/client/lib-client/` 冗余嵌套目录

## [0.1.0] - 待发布

### 新增
- 三个原创小游戏：2048、贪吃蛇、记忆翻牌（键盘 + 触屏，最高分本地保存）
- 公版阅读：西游记 100 回（723,527 字）、三国演义 120 回（594,453 字）
- 阅读器：目录、上下章、进度保存、字号调节、三种主题
- 积分账本：只追加、幂等、余额由 SUM 推导
- 9 条成就与自动求值
- 匿名身份（localStorage），不采集个人信息
- `/api/v1` 版本化接口与统一响应封套
- Feature flags、事件总线、埋点抽象
- 迁移机制（版本化 SQL + schema_migrations）
- 内容完整性三重校验（导入 / CI / 在线）

### 工程
- CI：lint / typecheck / test / 内容校验 / build / 依赖审计门禁
- 依赖审计采用显式豁免机制，豁免项登记在 SECURITY.md
- 提交模板、Issue 模板、CODEOWNERS

### 安全
- 全部写接口 zod 校验，SQL 全参数化
- CSP、X-Frame-Options、nosniff、Referrer-Policy
- 修复：普通用户 keepOwner 越权写；改密不校验旧密码；未登录可读隐私字段
