-- 站内通知（Phase 3.4）
-- 归属用 reader_id，与收藏书签一致；登录后经 reader_bind 归属账号

CREATE TABLE IF NOT EXISTS notifications (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  reader_id  TEXT NOT NULL,
  kind       TEXT NOT NULL DEFAULT 'system',   -- system | achievement | announce | reply
  title      TEXT NOT NULL,
  body       TEXT,
  link       TEXT,                             -- 点击跳转路径，可空
  read_at    TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_reader ON notifications(reader_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(reader_id, read_at);
