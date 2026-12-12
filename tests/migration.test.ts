/**
 * 迁移幂等测试
 *
 * 规则（ADR-003）：迁移按文件名顺序执行，已应用版本记入 schema_migrations，
 * 重复执行不得重跑、不得报错、不得丢已有数据。CI 每次启动前都会跑一次 migrate，
 * 因此「跑四次也没事」是硬要求。
 *
 * 说明：scripts/migrate.ts 在 import 时即执行 main() 并在失败时 process.exit，
 * 不能直接 import 进测试，这里复刻同一份执行逻辑（读目录 → 跳过已应用 → 事务内执行 + 记账）。
 */
import { describe, it, expect, beforeEach, afterAll, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const MIGRATIONS_DIR = path.join(process.cwd(), 'src/lib/db/migrations');

/** 7 张业务表（schema_migrations 为元数据表，单独断言） */
const BUSINESS_TABLES = [
  'books',
  'chapters',
  'readers',
  'reading_progress',
  'game_scores',
  'points_ledger',
  'achievements_unlocked'
] as const;

type Db = typeof import('../src/lib/db');

let db: Db;
const created: string[] = [];

const META_DDL = `CREATE TABLE IF NOT EXISTS schema_migrations (
  version    TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
)`;

/** 复刻 scripts/migrate.ts：返回本次实际应用的迁移个数 */
function applyMigrations(client: Db): { applied: number; files: string[] } {
  client.exec(META_DDL);

  const done = new Set(
    client.query<{ version: string }>('SELECT version FROM schema_migrations').map((r) => r.version)
  );

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  let applied = 0;
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    client.exec('BEGIN');
    try {
      client.execScript(sql);
      client.exec('INSERT INTO schema_migrations(version, applied_at) VALUES (?, ?)', [
        file,
        new Date().toISOString()
      ]);
      client.exec('COMMIT');
      applied += 1;
    } catch (e) {
      client.exec('ROLLBACK');
      throw e;
    }
  }
  return { applied, files };
}

function tableNames(client: Db): Set<string> {
  const rows = client.query<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
  );
  return new Set(rows.map((r) => r.name));
}

beforeEach(async () => {
  const file = `/tmp/frp-test-${Date.now()}-${Math.random().toString(36).slice(2)}.db`;
  process.env.DATABASE_FILE = file;
  created.push(file, `${file}-wal`, `${file}-shm`);
  vi.resetModules();
  db = await import('../src/lib/db');
});

afterAll(() => {
  for (const f of created) {
    try {
      fs.rmSync(f, { force: true });
    } catch {
      /* 清理失败不影响结论 */
    }
  }
});

/** 迁移文件数：新增迁移时测试自动跟随，不再硬编码 */
const MIGRATION_COUNT = fs
  .readdirSync('src/lib/db/migrations')
  .filter((f) => f.endsWith('.sql')).length;

describe('迁移幂等', () => {
  it('连续执行两次迁移：第二次不报错且没有重复应用', () => {
    const first = applyMigrations(db);
    expect(first.applied).toBe(MIGRATION_COUNT);

    const second = applyMigrations(db);
    expect(second.applied).toBe(0);
  });

  it('迁移四次后 schema_migrations 不重复记录', () => {
    for (let i = 0; i < 4; i += 1) applyMigrations(db);

    const rows = db.query<{ version: string; applied_at: string }>(
      'SELECT version, applied_at FROM schema_migrations'
    );
    expect(rows).toHaveLength(MIGRATION_COUNT);
  });

  it('迁移记录写入正确版本号与可解析的时间戳', () => {
    applyMigrations(db);
    const row = db.queryOne<{ version: string; applied_at: string }>(
      'SELECT version, applied_at FROM schema_migrations'
    );
    expect(row?.version).toMatch(/^\d{3}_.+\.sql$/);
    expect(Number.isNaN(Date.parse(String(row?.applied_at)))).toBe(false);
  });
});

describe('表结构', () => {
  it('7 张业务表全部存在', () => {
    applyMigrations(db);
    const names = tableNames(db);
    for (const table of BUSINESS_TABLES) {
      expect(names.has(table), `缺少表 ${table}`).toBe(true);
    }
  });

  it('元数据表 schema_migrations 存在', () => {
    applyMigrations(db);
    expect(tableNames(db).has('schema_migrations')).toBe(true);
  });

  it('points_ledger 具备幂等唯一约束 (reader_id, reason, ref_type, ref_id)', () => {
    applyMigrations(db);
    const row = db.queryOne<{ sql: string }>(
      "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'points_ledger'"
    );
    const ddl = String(row?.sql ?? '').toLowerCase();
    expect(ddl).toContain('unique');
    expect(ddl).toContain('reader_id');

    // 直接验证约束生效：同键第二条必须抛错
    db.exec(
      `INSERT INTO points_ledger(reader_id, delta, reason, ref_type, ref_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      ['r-aaaaaaaa', 5, 'chapter.read', 'chapter', 'xiyouji:1:2026-12-12', new Date().toISOString()]
    );
    expect(() =>
      db.exec(
        `INSERT INTO points_ledger(reader_id, delta, reason, ref_type, ref_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        ['r-aaaaaaaa', 5, 'chapter.read', 'chapter', 'xiyouji:1:2026-12-12', new Date().toISOString()]
      )
    ).toThrow();
  });
});

describe('重复迁移不破坏已有数据', () => {
  it('第二次迁移后原有数据仍在', () => {
    applyMigrations(db);
    db.exec(
      `INSERT INTO books(id, title, author, dynasty, description, source_json, chapter_count, char_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ['xiyouji', '西游记', '吴承恩', '明', 'desc', '{}', 100, 723527]
    );

    applyMigrations(db);

    const row = db.queryOne<{ title: string }>('SELECT title FROM books WHERE id = ?', ['xiyouji']);
    expect(row?.title).toBe('西游记');
    expect(db.query<{ id: string }>('SELECT id FROM books')).toHaveLength(1);
  });
});
