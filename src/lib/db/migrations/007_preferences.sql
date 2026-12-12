-- 用户偏好（Phase 3.6）
-- 键值对存储，归属 reader_id；登录后经 reader_bind 归属账号，换设备可恢复

CREATE TABLE IF NOT EXISTS preferences (
  reader_id  TEXT NOT NULL,
  key        TEXT NOT NULL,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (reader_id, key)
);
