# 部署

## 环境要求

- Node.js >= 22.5（依赖内置 `node:sqlite`）
- 磁盘：代码 ~5MB + 数据库 ~5MB（含 130 万字正文）
- 内存：常驻约 100MB

## 方式一：直接跑（推荐个人站）

```bash
git clone https://github.com/<owner>/fun-read-play.git
cd fun-read-play
npm ci --omit=dev
cp .env.example .env
npm run db:migrate
npm run db:seed
npm run build
PORT=3000 npm start
```

用 systemd 守护：

```ini
[Unit]
Description=Fun Read Play
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/opt/fun-read-play
Environment=NODE_ENV=production
Environment=PORT=3000
EnvironmentFile=/opt/fun-read-play/.env
ExecStart=/usr/bin/node node_modules/next/dist/bin/next start
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

反代（nginx）：

```nginx
server {
  listen 80;
  server_name example.com;

  client_max_body_size 1m;

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }

  # 静态资源长缓存
  location /_next/static/ {
    proxy_pass http://127.0.0.1:3000;
    add_header Cache-Control "public, max-age=31536000, immutable";
  }
}
```

## 方式二：Docker

```dockerfile
FROM node:22-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/.next ./.next
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./
COPY --from=build /app/public ./public
COPY --from=build /app/src/lib/db/migrations ./src/lib/db/migrations
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/content ./content
RUN mkdir -p /app/data
VOLUME ["/app/data"]
EXPOSE 3000
CMD ["sh", "-c", "node node_modules/tsx/dist/cli.mjs scripts/migrate.ts && node node_modules/next/dist/bin/next start"]
```

数据卷必须持久化 `/app/data`（SQLite 文件）。

## 数据库迁移

```bash
npm run db:migrate    # 幂等，已应用的跳过
```

规则：
- 迁移文件 `src/lib/db/migrations/NNN_name.sql`，编号递增
- **禁止修改已合并的迁移**
- 上线顺序：先备份 → 迁移 → 重启 → 健康检查

## 备份与恢复

```bash
# 备份（SQLite 在线安全备份）
sqlite3 data/app.db ".backup '/var/backups/frp-$(date +%F).db'"

# 或直接复制（服务停止时）
systemctl stop fun-read-play && cp data/app.db /var/backups/ && systemctl start fun-read-play

# 恢复
systemctl stop fun-read-play
cp /var/backups/frp-2026-12-12.db data/app.db
systemctl start fun-read-play
```

建议 cron 每日 04:00 备份并保留 7 天。

## 回滚

| 场景 | 操作 |
|---|---|
| 代码问题 | `git revert <sha>` 或部署上一个 tag，`npm ci && npm run build` 后重启 |
| 迁移出问题 | 迁移未改数据则回滚代码即可；改了数据则用备份恢复 + 回滚代码 |
| 整体回滚到某个版本 | `git checkout v0.1.0 && npm ci && npm run build && systemctl restart` |

## 健康检查

```bash
curl -fsS http://127.0.0.1:3000/api/v1/health
# {"ok":true,"data":{"status":"ok","books":2,"chapters":220,...}}
```

建议反代层对该端点做存活探测。

## 安全清单

- [ ] `.env` 不入库（已在 `.gitignore`）
- [ ] 反代开 HTTPS（Let's Encrypt）
- [ ] 反代限流（如 `limit_req zone=one burst=20 nodelay`）
- [ ] 数据库文件权限 600，属主为服务用户
- [ ] 定期 `npm audit --omit=dev`（CI 已自动跑）
