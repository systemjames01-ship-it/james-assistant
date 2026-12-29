-- A reusable high-entropy recovery credential lets the owner restore the same Jâmes
-- session from a new device without access to the original device.
-- Only a SHA-256 digest is stored; the plaintext key is returned once at issuance.
CREATE TABLE IF NOT EXISTS james_device_recovery_v21 (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL UNIQUE,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  revoked_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_james_device_recovery_v21_active
  ON james_device_recovery_v21(token_hash, revoked_at);
