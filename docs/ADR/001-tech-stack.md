# ADR-001 技术栈选择

状态：已采纳　日期：2026-12-12

## 背景

需要交付一个可本地运行、可部署、可长期迭代的网站：3 个小游戏 + 公版小说阅读 + 积分成就。

## 选项

| 方案 | 优点 | 缺点 |
|---|---|---|
| Next.js 14 + TS + Tailwind | SSR 直读 SQLite、零额外 API 服务、部署简单 | 首屏框架开销 |
| Vite + React + Express 分离 | 前端轻 | 两套进程、部署复杂 |
| 纯静态 + 本地存储 | 最简单 | 无服务端校验、进度无法跨浏览器、积分可伪造 |

## 决定

Next.js 14 App Router + TypeScript + Tailwind CSS 3。

理由：
1. 阅读内容 130 万字，必须服务端直读 + 按章返回，SSR 天然合适
2. 积分账本、进度保存需要服务端校验，纯前端不可信
3. 单进程部署（Node + SQLite）对个人站足够，不必引入独立后端

## 后果

- 需要 Node 22.5+（依赖内置 `node:sqlite`）
- 首屏 87KB shared JS，在预算内
- 组件与服务端边界需注意：客户端模块不能被 Server Component dot-into（已在 games 模块拆分 metas/components 解决）
