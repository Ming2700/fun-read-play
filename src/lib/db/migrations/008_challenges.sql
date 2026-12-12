-- 每日挑战（Phase 5.2）
-- 每人每天一个挑战，奖励幂等；需求 feature flag daily_challenge

CREATE TABLE IF NOT EXISTS challenges (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  day          TEXT NOT NULL,              -- yyyy-mm-dd
  kind         TEXT NOT NULL,              -- game | reading
  title        TEXT NOT NULL,
  description  TEXT,
  game_id      TEXT,                       -- kind=game 时有效
  target       INTEGER NOT NULL,           -- 目标值（分数或章数）
  reward       INTEGER NOT NULL DEFAULT 10,
  created_at   TEXT NOT NULL,
  UNIQUE (day, kind, game_id)
);
CREATE INDEX IF NOT EXISTS idx_challenges_day ON challenges(day);

CREATE TABLE IF NOT EXISTS challenge_progress (
  reader_id    TEXT NOT NULL,
  challenge_id INTEGER NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
  best         INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT,
  PRIMARY KEY (reader_id, challenge_id)
);
