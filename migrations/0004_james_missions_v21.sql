-- Persistent, session-scoped mission journal for the bounded Worker orchestrator.
CREATE TABLE IF NOT EXISTS james_missions_v21 (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  objective TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  plan_json TEXT NOT NULL DEFAULT '[]',
  result_json TEXT NOT NULL DEFAULT '[]',
  error TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_james_missions_v21_session_created
ON james_missions_v21 (session_id, id DESC);
