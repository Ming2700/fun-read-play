-- 001_init.sql
-- MVP 基础表：书籍内容、匿名读者、阅读进度、游戏分数、积分账本、成就
-- 说明：用户/排行榜/评论/收藏/书签/管理后台等表见 docs/EXTENSIBILITY.md，MVP 不建空表

CREATE TABLE IF NOT EXISTS schema_migrations (
  version    TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
);

-- 书籍元数据（正文按章节拆表，避免单行过大）
CREATE TABLE IF NOT EXISTS books (
  id           TEXT PRIMARY KEY,
  title        TEXT NOT NULL,
  author       TEXT NOT NULL,
  dynasty      TEXT,
  description  TEXT,
  source_json  TEXT NOT NULL,   -- 来源、许可、校验信息
  chapter_count INTEGER NOT NULL,
  char_count   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS chapters (
  book_id    TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  idx        INTEGER NOT NULL,
  title      TEXT NOT NULL,
  content    TEXT NOT NULL,
  char_count INTEGER NOT NULL,
  PRIMARY KEY (book_id, idx)
);

-- 匿名读者：MVP 用本地生成的 ID，不收集任何个人信息
CREATE TABLE IF NOT EXISTS readers (
  id           TEXT PRIMARY KEY,
  created_at   TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reading_progress (
  reader_id   TEXT NOT NULL,
  book_id     TEXT NOT NULL,
  chapter_idx INTEGER NOT NULL,
  percent     REAL NOT NULL DEFAULT 0,
  updated_at  TEXT NOT NULL,
  PRIMARY KEY (reader_id, book_id)
);

CREATE TABLE IF NOT EXISTS game_scores (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  reader_id  TEXT NOT NULL,
  game_id    TEXT NOT NULL,
  score      INTEGER NOT NULL,
  meta_json  TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_game_scores_reader ON game_scores(reader_id, game_id);
CREATE INDEX IF NOT EXISTS idx_game_scores_game_score ON game_scores(game_id, score DESC);

-- 积分账本：只追加，不改余额；余额由 SUM(delta) 推导
CREATE TABLE IF NOT EXISTS points_ledger (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  reader_id  TEXT NOT NULL,
  delta      INTEGER NOT NULL,
  reason     TEXT NOT NULL,
  ref_type   TEXT,
  ref_id     TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (reader_id, reason, ref_type, ref_id)   -- 幂等：同一事件只记一次
);
CREATE INDEX IF NOT EXISTS idx_points_reader ON points_ledger(reader_id);

CREATE TABLE IF NOT EXISTS achievements_unlocked (
  reader_id      TEXT NOT NULL,
  achievement_id TEXT NOT NULL,
  unlocked_at    TEXT NOT NULL,
  PRIMARY KEY (reader_id, achievement_id)
);
