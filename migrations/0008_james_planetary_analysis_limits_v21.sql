CREATE TABLE IF NOT EXISTS james_planetary_analysis_limits_v21 (
  client_hash TEXT PRIMARY KEY,
  window_started_at TEXT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0
);
