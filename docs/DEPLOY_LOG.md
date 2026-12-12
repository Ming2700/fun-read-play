# 部署记录

## 第一次真实部署 · 2026-12-12

### 环境

| 项 | 值 |
|---|---|
| 机器 | 腾讯云轻量 4 核 4G（ap-shanghai）· 118.25.194.164 |
| 部署目录 | `/opt/fun-read-play` |
| 端口 | 3000（80 被 dsh 面板占用，未动） |
| 服务 | `fun-read-play.service`（systemd，开机自启） |
| 数据库 | `data/app.db`（SQLite，9 个迁移） |
| 内容 | 2 本书 / 220 章 / 131.8 万字 |

### 访问地址

```
http://118.25.194.164:3000
```

### 部署步骤（可复制）

```bash
# 1. 克隆
sudo mkdir -p /opt/fun-read-play && sudo chown $USER:$USER /opt/fun-read-play
cd /opt/fun-read-play
git clone --branch main git@github.com:Ming2700/fun-read-play.git .

# 2. 依赖（必须完整安装，tsx 在 devDependencies 里）
npm ci --no-audit --no-fund

# 3. 配置
cat > .env <<'ENV'
NODE_ENV=production
PORT=3000
HOST=0.0.0.0
NEXT_PUBLIC_SITE_NAME=Fun Read Play
NEXT_PUBLIC_SITE_URL=http://118.25.194.164:3000
DATABASE_FILE=./data/app.db
NEXT_PUBLIC_FEATURE_FLAGS=leaderboard,daily_challenge,comments
NEXT_PUBLIC_ANALYTICS=noop
LOG_LEVEL=info
SLOW_REQUEST_MS=500
SESSION_DAYS=30
LOGIN_LOCK_WINDOW_MS=600000
LOGIN_LOCK_THRESHOLD=5
RATE_LIMIT_ENABLED=on
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX=120
RATE_LIMIT_WRITE_MAX=30
METRICS_TOKEN=
ENV
chmod 600 .env

# 4. 建库
npm run db:migrate
npm run db:seed

# 5. 构建
npm run build

# 6. systemd
sudo tee /etc/systemd/system/fun-read-play.service > /dev/null <<'UNIT'
[Unit]
Description=Fun Read Play
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/opt/fun-read-play
EnvironmentFile=/opt/fun-read-play/.env
ExecStart=/home/ubuntu/.local/node/bin/node node_modules/next/dist/bin/next start -p 3000 -H 0.0.0.0
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ReadWritePaths=/opt/fun-read-play/data
ProtectHome=read-only

[Install]
WantedBy=multi-user.target
UNIT

sudo systemctl daemon-reload
sudo systemctl enable --now fun-read-play
```

### 云防火墙

需在腾讯云控制台或 API 放行 TCP 3000：

```bash
# 已通过 Lighthouse API 配置
# 端口 3000 / 0.0.0.0/0 / ACCEPT
```

### 部署中踩的坑

| 问题 | 原因 | 解决 |
|---|---|---|
| `tsx: not found` | 用 `npm ci --omit=dev` 装了依赖，但 `db:migrate` 需要 devDependency 里的 tsx | 改为完整 `npm ci` |
| 防火墙规则不生效 | 工具参数名写错（顶层传了 Port/Protocol，应放在 FirewallRules 数组里） | 重新按正确结构调用 |
| 部署目录 git 异常 | 之前用 `--depth 1 --branch v1.0.0` 浅克隆，没有 main 引用 | 删掉重新克隆 main |
| 服务起不来 | 生产环境缺 `DATABASE_FILE`，配置校验 fail-fast | 补上该变量（这正是配置校验的设计目的） |

### 部署后发现的真实问题

**这是部署的最大价值——静态检查和 442 个测试都没发现的问题，真实视口一截图就暴露了。**

#### 1. 移动端导航溢出（严重）

```
390px 视口下：
  导航需要 584px → 溢出 194px
  13 个导航项被挤成竖排，整页横向滚动
```

**根因**：Phase 3–6 陆续加了 10 个导航项，全塞在顶部一行，只在桌面宽度勉强放得下。

**修复**（PR #64）：桌面顶部完整导航；移动端改底部 5 标签栏（首页/游戏/书架/排行/我的），其余功能收进设置页「更多功能」。

**验证**：`overflow: 0`（原 194px），底部 5 标签。

#### 2. 2048 棋盘视觉缺陷（中等）

**现象**：截图里出现「第 3 个深色方块」和突兀白块。

**排查**：抓 DOM 确认普通难度开局实际只有 2 个方块（设计如此），白色块是**空格渲染问题**。

**根因**：
- 方块用 `rgb(var(--brand) / alpha)` 叠加，低 alpha（0.12–0.19）在浅色底上几乎看不出，深色主题下对比度也不稳定
- 空格用 `bg-[surface]`（纯白），在浅灰棋盘上形成突兀白块

**修复**（PR #65）：
- 方块改 12 档明确色阶（`#eee4da` → `#edc22e` → `#3c3a32`）
- 空格改 `bg-[canvas]`
- 附带：数字位数多时字号自动缩小

**验证**：方块 `rgb(238,228,218)`，空格 `rgb(245,245,247)`。

#### 3. 服务器缺 emoji 字体（环境问题，非代码）

截图里所有 emoji 显示成方框。安装 `fonts-noto-color-emoji` 后正常。

**真实用户手机自带 emoji 字体，不受影响**——这是截图服务器的环境问题。

### 教训

1. **测试通过 ≠ 界面正确**。442 个测试 + 无障碍审计 + 构建，全都没发现导航溢出。
2. **必须用真实视口截图**。390px / 1440px 各看一次，比任何静态检查都有效。
3. **DOM 断言比截图可靠**。2048 的「第 3 个方块」是渲染伪影，抓 DOM 才能确认逻辑没问题。
4. **部署是最强的验收**。配置校验、字体依赖、git 状态、防火墙——这些单元测试永远碰不到。

### 当前状态

```
服务      active（systemd，开机自启）
公网      200（25 个页面全部验证）
健康检查  ok，DB latency 0ms
测试      442 个用例全绿
```

### 待办

- [ ] 配 HTTPS（需要域名）
- [ ] 接 Prometheus 监控（指标端点已就绪）
- [ ] 配每日备份 cron
- [ ] 观察 24 小时内存与错误日志
