-- 收藏与书签（Phase 3.3）
-- 两者都以 reader_id 为归属，登录后通过 reader_bind 关联到账号

CREATE TABLE IF NOT EXISTS favorites (
  reader_id  TEXT NOT NULL,
  book_id    TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (reader_id, book_id)
);
CREATE INDEX IF NOT EXISTS idx_favorites_reader ON favorites(reader_id, created_at DESC);

CREATE TABLE IF NOT EXISTS bookmarks (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  reader_id   TEXT NOT NULL,
  book_id     TEXT NOT NULL,
  chapter_idx INTEGER NOT NULL,
  note        TEXT,
  created_at  TEXT NOT NULL,
  UNIQUE (reader_id, book_id, chapter_idx)
);
CREATE INDEX IF NOT EXISTS idx_bookmarks_reader ON bookmarks(reader_id, created_at DESC);
