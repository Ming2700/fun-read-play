import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * SQLite 存储适配器（Node 内置 node:sqlite，零原生依赖）
 *
 * 为什么不用 Prisma/Drizzle：见 docs/ADR/003-sqlite-over-prisma.md
 * - 迁移仍走「版本化 SQL 文件 + schema_migrations 表」，禁止手改生产库
 * - 更换 Postgres 时只需替换本文件导出的 query/exec 接口（见 StorageAdapter 接口）
 */

export type Row = Record<string, unknown>;

export interface StorageAdapter {
  query<T = Row>(sql: string, params?: unknown[]): T[];
  exec(sql: string, params?: unknown[]): void;
  transaction<T>(fn: () => T): T;
}

function resolveDbFile(): string {
  const configured = process.env.DATABASE_FILE || './data/app.db';
  return path.isAbsolute(configured) ? configured : path.join(process.cwd(), configured);
}

let cached: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (cached) return cached;

  const file = resolveDbFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });

  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  cached = db;
  return db;
}

/** 只读/读写查询，返回普通对象数组 */
export function query<T = Row>(sql: string, params: unknown[] = []): T[] {
  const db = getDb();
  const stmt = db.prepare(sql);
  return stmt.all(...(params as never[])) as unknown as T[];
}

export function queryOne<T = Row>(sql: string, params: unknown[] = []): T | null {
  const rows = query<T>(sql, params);
  return rows[0] ?? null;
}

export function exec(sql: string, params: unknown[] = []): void {
  const db = getDb();
  const stmt = db.prepare(sql);
  stmt.run(...(params as never[]));
}

/**
 * 执行多语句脚本（迁移文件用）。
 * node:sqlite 的 prepare 只接受单条语句，多语句必须走 db.exec。
 */
export function execScript(sql: string): void {
  const db = getDb();
  db.exec(sql);
}

export function transaction<T>(fn: () => T): T {
  const db = getDb();
  db.exec('BEGIN');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export const adapter: StorageAdapter = { query, exec, transaction };
