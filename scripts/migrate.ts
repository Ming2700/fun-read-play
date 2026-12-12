/**
 * 迁移执行器
 *
 * 规则（ADR-003）：
 * - 所有结构变更写进 src/lib/db/migrations/NNN_*.sql，按文件名排序执行
 * - 已执行版本记入 schema_migrations，重复执行不会重跑
 * - 禁止手改生产库：CI 会在启动前跑一次 migrate
 *
 * 用法：npm run db:migrate
 */
import fs from 'node:fs';
import path from 'node:path';
import { exec, execScript, getDb, query } from '../src/lib/db/index.js';

const MIGRATIONS_DIR = path.join(process.cwd(), 'src/lib/db/migrations');

function ensureMeta() {
  exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  )`);
}

function applied(): Set<string> {
  const rows = query<{ version: string }>('SELECT version FROM schema_migrations');
  return new Set(rows.map((r) => r.version));
}

function main() {
  getDb();
  ensureMeta();

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const done = applied();
  let count = 0;

  for (const file of files) {
    if (done.has(file)) {
      console.log(`[migrate] 跳过（已应用）: ${file}`);
      continue;
    }
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    exec('BEGIN');
    try {
      execScript(sql);
      exec('INSERT INTO schema_migrations(version, applied_at) VALUES (?, ?)', [
        file,
        new Date().toISOString()
      ]);
      exec('COMMIT');
      count += 1;
      console.log(`[migrate] 已应用: ${file}`);
    } catch (e) {
      exec('ROLLBACK');
      console.error(`[migrate] 失败: ${file}`, e);
      process.exit(1);
    }
  }

  console.log(`[migrate] 完成，本次应用 ${count} 个迁移，共 ${files.length} 个`);
}

main();
