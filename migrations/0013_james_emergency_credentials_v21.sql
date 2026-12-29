-- Owner-selected short emergency PIN + main password, stored only as a salted PBKDF2 verifier.
CREATE TABLE IF NOT EXISTS james_device_credentials_v21 (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  session_id TEXT NOT NULL UNIQUE,
  salt_hex TEXT NOT NULL,
  verifier_hex TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS james_device_auth_limits_v21 (
  attempt_key TEXT PRIMARY KEY,
  window_started_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0
);
