# API 契约 · v1

Base：`/api/v1`　格式：JSON　字符集：UTF-8

## 通用约定

**成功**

```json
{ "ok": true, "data": { } }
```

**失败**

```json
{ "ok": false, "error": { "code": "validation_error", "message": "参数不合法", "details": {} } }
```

| code | HTTP | 含义 |
|---|---|---|
| `validation_error` | 422 | 请求体不符合 zod schema |
| `no_reader` | 401 | 缺少或非法的 `x-reader-id` |
| `not_found` | 404 | 资源不存在 |
| `bad_index` | 422 | 章节序号不合法 |
| `unknown_game` | 404 | 游戏未注册 |
| `internal_error` | 500 | 服务端异常（不返回堆栈） |

**需要身份的接口**：`GET /progress`、`POST /progress`、`POST /scores`、`GET /points`。
`GET /achievements` 匿名可访问，但未带身份时只返回未解锁状态。

**身份**

MVP 无登录。客户端在 localStorage 生成匿名 ID，通过请求头传递：

```
x-reader-id: r-<uuid>
```

服务端用 `/^[a-z0-9-]{8,64}$/i` 校验，不合法按未登录处理。

**版本策略**：破坏性变更升 `/api/v2`，v1 至少保留一个大版本周期。

---

## GET /api/v1/health

健康检查与规模概览。

```json
{ "ok": true, "data": { "status": "ok", "uptime": 15, "books": 2, "chapters": 220, "time": "..." } }
```

## GET /api/v1/books

书架列表（不含正文）。

```json
{ "ok": true, "data": [
  {
    "id": "xiyouji", "title": "西游记", "author": "吴承恩", "dynasty": "明",
    "description": "...", "chapterCount": 100, "charCount": 723527,
    "source": { "type": "public_domain", "origin": "...", "license": "Public Domain", "checksumSha256": "..." }
  }
] }
```

## GET /api/v1/books/:id

书籍详情 + 目录（不含正文）。

```json
{ "ok": true, "data": {
  "id": "xiyouji", "title": "西游记", "...": "...",
  "chapters": [ { "index": 1, "title": "第一回 ...", "charCount": 7055 } ]
} }
```

## GET /api/v1/books/:id/chapters/:index

单章正文。

```json
{ "ok": true, "data": {
  "bookId": "xiyouji", "index": 1, "title": "第一回 ...",
  "content": "……", "prev": null, "next": 2, "total": 100
} }
```

`prev` / `next` 为 `null` 表示首/末章。

## GET /api/v1/books/:id/verify

完整性校验（内容合规门禁用）。

```json
{ "ok": true, "data": {
  "bookId": "xiyouji", "declaredChapters": 100, "actualChapters": 100,
  "missingChapters": [], "declaredChars": 723527, "actualChars": 723527, "consistent": true
} }
```

## GET /api/v1/games

游戏元数据列表（组件不走 JSON）。

```json
{ "ok": true, "data": [
  { "id": "2048", "title": "2048", "tagline": "...", "difficulties": ["easy","normal","hard"],
    "controls": { "keyboard": "...", "touch": "..." }, "rules": ["..."], "scoring": "...", "basePoints": 10 }
] }
```

## GET /api/v1/progress

当前读者的全部阅读进度。需 `x-reader-id`。

```json
{ "ok": true, "data": [ { "bookId": "xiyouji", "chapterIdx": 1, "percent": 0.95, "updatedAt": "..." } ] }
```

## POST /api/v1/progress

保存进度。**需 `x-reader-id`**（写的是当前读者的进度）。`percent >= 0.9` 视为读完，记积分（每章每天一次）并求值成就。

```json
// 请求
{ "bookId": "xiyouji", "chapterIdx": 1, "percent": 0.95 }

// 响应
{ "ok": true, "data": { "saved": true, "earnedPoints": true,
  "unlocked": [ { "id": "first_chapter", "title": "开卷有益", "icon": "📖" } ] } }
```

## POST /api/v1/scores

上报一局成绩，写分数、发积分、求值成就。需 `x-reader-id`。

```json
// 请求
{ "gameId": "2048", "score": 1200, "difficulty": "normal",
  "roundId": "9f1c2b7e-...", "meta": { "tiles": 64 } }

// 响应
{ "ok": true, "data": { "saved": true, "earnedPoints": true, "balance": 34, "unlocked": [] } }
```

校验：`score` 0–10,000,000 整数；`gameId` 必须在注册表中；
`roundId` 为客户端**每局开始时生成**的 UUID，服务端以其为幂等键 —— 同一局重复上报只记一次积分。

> 为什么不用时间戳：`gameId:timestamp` 永不去重，重复提交同一局即可无限刷分。

## GET /api/v1/points

积分余额与最近 20 条流水。需 `x-reader-id`。

```json
{ "ok": true, "data": { "balance": 39, "history": [
  { "id": 2, "delta": 5, "reason": "chapter.read", "refType": "chapter", "refId": "xiyouji:1:2026-12-12", "createdAt": "..." }
] } }
```

## GET /api/v1/achievements

全部成就与解锁状态。匿名访问返回未解锁列表。

```json
{ "ok": true, "data": {
  "achievements": [ { "id": "first_game", "title": "初试身手", "description": "...", "icon": "🎮", "unlocked": true } ],
  "unlockedCount": 4,
  "stats": { "chaptersRead": 1, "gamesPlayed": 1, "bestScore": 880, "totalScore": 880, "points": 33, "booksStarted": 1 }
} }
```

---

## 积分规则（契约的一部分）

| 事件 | 积分 | 幂等键 |
|---|---|---|
| 读完一章 | +5 | `reader + chapter.read + book:chapter:yyyy-mm-dd` |
| 完成一局游戏 | `basePoints + min(30, ⌊score/100⌋×2)` | `reader + game.complete + gameId:roundId` |

积分只追加，不改余额；余额 = `SUM(delta)`。

## 未来接口（未实现，占位）

| 接口 | 状态 |
|---|---|
| `GET /api/v1/leaderboard` | feature flag `leaderboard` |
| `POST /api/v1/bookmarks` | feature flag `bookmarks` |
| `POST /api/v1/comments` | feature flag `comments` |
| `POST /api/v1/auth/login` | 预留，见 ARCHITECTURE#用户系统 |
