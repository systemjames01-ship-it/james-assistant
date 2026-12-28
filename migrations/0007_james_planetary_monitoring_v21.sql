CREATE TABLE IF NOT EXISTS james_planetary_events_v21 (
  event_key TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  source_url TEXT,
  source_updated_at TEXT,
  details_json TEXT NOT NULL,
  first_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
  status TEXT NOT NULL DEFAULT 'open'
);
CREATE INDEX IF NOT EXISTS idx_james_planetary_events_v21_recent ON james_planetary_events_v21(last_seen_at DESC);
CREATE INDEX IF NOT EXISTS idx_james_planetary_events_v21_severity ON james_planetary_events_v21(severity, last_seen_at DESC);
CREATE TABLE IF NOT EXISTS james_planetary_runs_v21 (
  id TEXT PRIMARY KEY,
  started_at TEXT NOT NULL,
  completed_at TEXT NOT NULL,
  status TEXT NOT NULL,
  sources_json TEXT NOT NULL,
  events_seen INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_james_planetary_runs_v21_recent ON james_planetary_runs_v21(completed_at DESC);
