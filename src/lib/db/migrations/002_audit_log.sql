-- 审计事件表
-- 记录「谁在什么时候对什么做了什么」，用于内容导入、配置变更、管理操作的追溯。
-- 只追加，不更新不删除（保留策略见 docs/OBSERVABILITY.md）。

CREATE TABLE IF NOT EXISTS audit_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  action      TEXT NOT NULL,          -- content.import / flag.toggle / admin.login ...
  actor       TEXT NOT NULL,          -- 'system' | 'reader:<id>' | 'admin:<id>'
  target_type TEXT,                   -- book / flag / config / reader
  target_id   TEXT,
  result      TEXT NOT NULL DEFAULT 'ok',  -- ok | failed
  detail_json TEXT,                   -- 结构化补充信息（已脱敏）
  request_id  TEXT,
  created_at  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_log(action, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_actor  ON audit_log(actor, created_at DESC);
