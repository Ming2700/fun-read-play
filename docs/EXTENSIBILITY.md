# 扩展点

> 目标：新增游戏 / 内容源 / 成就 / 页面 / API 时，**不改核心代码**。
> 每个扩展点都有最小示例，不是口号。

---

## 1. 新增一个游戏

两步，核心代码零改动。

### ① 加元数据（`src/modules/games/metas.ts`）

```ts
export const gameMetas: GameMeta[] = [
  // ...已有的
  {
    id: 'tetris',
    title: '方块',
    tagline: '堆满一行就消掉',
    description: '经典下落方块。',
    difficulties: ['easy', 'normal', 'hard'],
    controls: { keyboard: '← → 移动，↑ 旋转，↓ 加速，空格硬降', touch: '底部按钮操作' },
    rules: ['七种方块随机下落', '填满一整行即消除', '堆到顶部结束'],
    scoring: '每消一行 100 分，等级越高越快',
    basePoints: 10,
    icon: '🧱'
  }
];
```

### ② 加组件映射（`src/modules/games/components.tsx`）

```tsx
import { Tetris } from './defs/tetris.def';

export const gameComponents: Record<string, ComponentType<GameProps>> = {
  // ...已有的
  tetris: Tetris
};
```

### ③ 写组件（`src/modules/games/defs/tetris.def.tsx`）

```tsx
'use client';
export function Tetris({ difficulty, onFinish, playerLabel }: GameProps) {
  // 结束时调用 onFinish(score, meta) —— 宿主会自动落库、发积分、求值成就
}
```

**为什么分三个文件**：Server Component 不能 dot-into 客户端模块的导出对象（Next 会抛
`Cannot access X on the server`）。元数据必须纯数据，组件单独在客户端边界。

**自动获得的能力**：列表页展示、`/games/tetris` 路由、成绩落库、积分、成就、`GET /api/v1/games`。

---

## 2. 新增一个内容源

实现 `ContentSourceAdapter`（`src/modules/reading/types.ts`）：

```ts
export interface ContentSourceAdapter {
  id: string;
  label: string;
  list(): Promise<BookSummary[]>;
  load(bookId: string): Promise<BookFile | null>;
}
```

示例（接入一个本地 Markdown 目录）：

```ts
// src/modules/reading/sources/local-md.ts
export const localMd: ContentSourceAdapter = {
  id: 'local-md',
  label: '本地 Markdown',
  async list() {
    return fs.readdirSync('content/md').map(toSummary);
  },
  async load(id) {
    return parseMarkdown(path.join('content/md', id + '.md'));
  }
};
```

注册后在书架页按 `source.id` 分组展示即可。当前 MVP 只有一个来源（`content/books/*.json` 经 `db:seed` 入库），
`BookFile` 契约不变，接入新源不需要改页面。

---

## 3. 新增一个成就

在 `src/modules/achievements/defs.ts` 的数组里 push 一条：

```ts
{
  id: 'night_owl',
  title: '夜猫子',
  description: '凌晨 0–5 点读完一章',
  icon: '🌙',
  check: (ctx) => ctx.stats.chaptersRead > 0   // 需要更细的条件就扩展 ReaderStats
}
```

求值时机：`POST /progress`（读完）与 `POST /scores`（游戏结束）后自动 `evaluate()`。
若需要新维度（如阅读时段），在 `ReaderStats` 加字段并在 `collectStats` 里补一条查询。

---

## 4. 新增一个页面 / 导航项

1. 在 `src/app/<path>/page.tsx` 建服务端页面（需要数据就调 `modules/*` 的仓储）
2. 在 `src/components/SiteNav.tsx` 的 `links` 数组加一项：

```ts
{ href: '/stats', label: '统计' }
```

导航高亮自动跟随 `usePathname()`，无需额外配置。

---

## 5. 新增一个 API

在 `src/app/api/v1/<name>/route.ts`：

```ts
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  return guard(async () => ok({ hello: 'world' }));
}
```

约定：
- 响应统一 `{ ok, data }` / `{ ok, error }`（`src/lib/http.ts`）
- 写入参数必须过 zod（`src/lib/validation.ts`）
- 需要身份时用 `readerFromRequest(req)`
- 破坏性变更升 `/api/v2`

新接口要同步更新 `docs/API.md`，否则 QA 的契约测试会失败。

---

## 6. Feature Flag

`src/lib/flags.ts` 加名字 → `.env` 里写：

```bash
NEXT_PUBLIC_FEATURE_FLAGS=daily_challenge,leaderboard
```

使用：

```ts
import { flags } from '@/lib/flags';
if (flags.isOn('leaderboard')) { /* ... */ }
```

**未完成功能必须默认关闭**，UI 上可显示「开发中」占位。

---

## 7. 新增阅读主题

`src/modules/reading/themes.ts` 的 `readerThemes` 加一条，并在 `globals.css` 定义对应 CSS 变量：

```css
[data-reading='night-blue'] {
  --canvas: 12 18 32;
  --surface: 20 28 46;
  --ink: 220 228 245;
}
```

阅读器会自动渲染主题按钮（遍历注册表），无需改组件。

---

## 8. 换存储（SQLite → Postgres）

`src/lib/db/index.ts` 导出 `StorageAdapter` 接口：

```ts
export interface StorageAdapter {
  query<T>(sql: string, params?: unknown[]): T[];
  exec(sql: string, params?: unknown[]): void;
  transaction<T>(fn: () => T): T;
}
```

实现一个 pg 版本（`query` 改 async 时需要同步调整调用方，或改用同步封装如 `pg-sync`），
其余模块通过 `query/queryOne/exec` 调用，不直接依赖 sqlite。

---

## 9. 事件扩展

业务代码 `emit({ type: 'game.completed', ... })`，订阅方在应用启动时 `on('game.completed', handler)`。

已定义事件（`src/lib/events/bus.ts`）：

| 事件 | 触发点 | 订阅方 |
|---|---|---|
| `game.completed` | 成绩上报 | 积分、成就、埋点 |
| `chapter.read` | 读完一章 | 积分、成就、埋点 |
| `reading.progress` | 保存进度 | 埋点 |
| `achievement.unlocked` | 解锁成就 | 埋点、未来的推送 |
| `points.changed` | 积分变动 | 埋点、未来的通知 |

接消息队列时把 `emit` 换成 publish，订阅方变消费者，业务代码不动。

---

## 10. 用户系统（预留，未实现）

见 [ARCHITECTURE.md#用户系统预留](ARCHITECTURE.md)。要点：匿名 `readers.id` 保持不变，
新增 `reader_bind(reader_id, user_id)`，登录后历史数据无需迁移。

---

## 11. 管理后台（预留，未实现）

| 功能 | 计划落点 | flag |
|---|---|---|
| 内容导入 | `POST /api/v1/admin/books` | `admin_import` |
| 来源审核 | 展示 `books.source_json`，审核走 PR 流程 | — |
| flag 管理 | 读 `lib/flags`，未来接数据库覆盖 | — |
| 数据统计 | 聚合 `game_scores` / `points_ledger` | — |

MVP 不建后台页面，避免空壳；内容用脚本导入已够用。

---

## 12. 搜索（预留）

当前书架只有静态列表。计划：
- 短文本：`LIKE` 查询标题/作者（已可用，未做 UI）
- 正文全文：`chapters.content` 建 FTS5 虚表，`SELECT ... MATCH ?`

接口设计成 `searchBooks(q) / searchChapters(q)`（`modules/reading/repository.ts`），
MVP 只实现前者，后者留空函数并标注 TODO。

---

## 13. 新增日志字段

直接传即可，无需改 logger：

```ts
logger.child({ module: 'reading' }).info('chapter loaded', {
  bookId, chapterIdx, durationMs, cacheHit: false
});
```

字段会自动脱敏并进入 JSON。若要固化字段（便于日志平台建索引），在
`docs/OBSERVABILITY.md` 的字段表里登记。

## 14. 新增指标

当前未暴露 `/metrics`。接入步骤：

1. 新建 `src/app/api/metrics/route.ts`，输出 Prometheus 文本
2. 数据源：`cache.stats()`、logger 环形缓冲、DB 查询计数
3. 在 `docs/OBSERVABILITY.md` 的指标表登记

## 15. 新增后台任务

```ts
import { registerTask, runner } from '@/lib/tasks';

registerTask('content.import', async (payload) => {
  // 实现
  return { imported: 2 };
});

await runner.run('content.import', { dir: 'content/books' });
```

MVP 同步执行；换队列时只改 `runner` 实现。

## 16. 接入缓存

```ts
import { cache } from '@/lib/cache';

const hit = cache.get<Chapter>(`chapter:${bookId}:${idx}`);
if (hit) return hit;
const chapter = loadFromDb(bookId, idx);
cache.set(`chapter:${bookId}:${idx}`, chapter, 5 * 60_000);
return chapter;
```

换 Redis：实现 `CacheStore` 接口后替换 `cache` 单例。

## 17. 记录审计事件

```ts
import { record } from '@/lib/audit';

record({
  action: 'content.import',
  actor: 'admin:1',
  targetType: 'books',
  targetId: 'xiyouji',
  result: 'ok',
  detail: { chapters: 100 },
  requestId
});
```

新增 action 时同步扩展 `AuditAction` 联合类型。
