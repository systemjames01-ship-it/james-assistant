-- One-time, short-lived bearer tokens for explicitly pairing another personal device.
-- The token is stored only as a SHA-256 digest and can be consumed once.
CREATE TABLE IF NOT EXISTS james_session_transfers_v21 (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  consumed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_james_session_transfers_v21_expiry
  ON james_session_transfers_v21(expires_at);
