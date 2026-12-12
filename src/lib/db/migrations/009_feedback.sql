-- 用户反馈（Phase 5.6）
-- 归属 reader_id；登录后经 reader_bind 关联账号

CREATE TABLE IF NOT EXISTS feedback (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  reader_id  TEXT NOT NULL,
  kind       TEXT NOT NULL DEFAULT 'other',  -- bug | feature | content | other
  title      TEXT NOT NULL,
  body       TEXT NOT NULL,
  contact    TEXT,                            -- 可选联系方式（用户自愿填）
  status     TEXT NOT NULL DEFAULT 'open',    -- open | reviewing | resolved | rejected
  reply      TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_feedback_reader ON feedback(reader_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_status ON feedback(status, created_at DESC);
