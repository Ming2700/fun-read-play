/**
 * 游戏注册表（Server 安全入口）。
 *
 * 这里只 re-export 纯数据：Server Component、API 路由可以放心 import，
 * 不会把 React 组件（及其 hooks、浏览器依赖）拉进服务端依赖图。
 *
 * 为什么组件单独放 `./components.tsx`：
 * - 游戏组件需要 `'use client'`、useState/useEffect 与 localStorage；
 * - 元数据要被 Server Component 与 `GET /api/v1/games` 读取；
 * - 若二者同文件，`'use client'` 会把整份元数据也变成客户端模块，
 *   并且服务端 import 时会触发客户端边界错误。
 *
 * 新增游戏的步骤：
 * 1. 在 `metas.ts` 加一条 `GameMeta`；
 * 2. 在 `defs/` 下实现 `'use client'` 组件；
 * 3. 在 `components.tsx` 的 `gameComponents` 里加一项映射。
 * 元数据与组件用同一个 `id` 关联，缺映射时 `getGameComponent` 返回 undefined。
 */

export { gameMetas, listGameMetas, getGameMeta } from './metas';
export type { GameMeta, Difficulty } from './types';
