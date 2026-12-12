-- 账号体系（Phase 2）
-- 设计原则：
-- 1. 匿名 readers 表保持不变，登录后通过 reader_bind 关联，历史进度无需迁移
-- 2. 密码只存 scrypt 哈希（Node 内置 crypto，无原生依赖）
-- 3. 会话独立成表，可多设备、可吊销
-- 4. 登录尝试独立成表，用于限流与审计

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,              -- u_<base36 时间>_<随机>
  username      TEXT NOT NULL UNIQUE,          -- 登录名（邮箱/手机号/昵称，统一小写存储）
  password_hash TEXT NOT NULL,                 -- scrypt$N$r$p$salt$hash
  display_name  TEXT,
  role          TEXT NOT NULL DEFAULT 'user',  -- user | editor | admin
  status        TEXT NOT NULL DEFAULT 'active',-- active | banned
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  token       TEXT PRIMARY KEY,                -- 32 字节随机 hex
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL,
  expires_at  TEXT NOT NULL,
  user_agent  TEXT,
  ip          TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

-- 匿名读者与账号的绑定：一个匿名 ID 只能绑一个账号，一个账号可绑多个设备
CREATE TABLE IF NOT EXISTS reader_bind (
  reader_id TEXT PRIMARY KEY,
  user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bound_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reader_bind_user ON reader_bind(user_id);

-- 登录尝试：用于限流（同一 key 在窗口内失败次数）与审计
CREATE TABLE IF NOT EXISTS login_attempts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  key        TEXT NOT NULL,                    -- 'user:<username>' 或 'ip:<addr>'
  success    INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_login_attempts_key ON login_attempts(key, created_at DESC);
