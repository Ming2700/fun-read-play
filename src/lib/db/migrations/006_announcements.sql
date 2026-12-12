-- 公告（Phase 3.5）
-- 全局可见，不属于任何读者；发布权限由 RBAC 控制（content:write）

CREATE TABLE IF NOT EXISTS announcements (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  title        TEXT NOT NULL,
  body         TEXT NOT NULL,
  pinned       INTEGER NOT NULL DEFAULT 0,
  status       TEXT NOT NULL DEFAULT 'published', -- draft | published | archived
  published_at TEXT,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_announcements_list ON announcements(status, pinned DESC, published_at DESC);
