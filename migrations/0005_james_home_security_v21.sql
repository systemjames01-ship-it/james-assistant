-- Foundation for authorized residential/site monitoring and device inventory.
-- This schema records assets, observations and approval-gated intents.
-- It does not provide direct device control; adapters and strong pairing are required.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS james_sites_v21 (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  name TEXT NOT NULL,
  site_type TEXT NOT NULL DEFAULT 'residence',
  timezone TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS james_devices_v21 (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL,
  name TEXT NOT NULL,
  device_type TEXT NOT NULL,
  vendor TEXT,
  model TEXT,
  protocol TEXT,
  connection_state TEXT NOT NULL DEFAULT 'unknown',
  trust_state TEXT NOT NULL DEFAULT 'pending_pairing',
  capabilities_json TEXT NOT NULL DEFAULT '[]',
  last_seen_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (site_id) REFERENCES james_sites_v21(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_james_devices_v21_site_type
  ON james_devices_v21(site_id, device_type);

CREATE TABLE IF NOT EXISTS james_device_events_v21 (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  observed_at TEXT NOT NULL DEFAULT (datetime('now')),
  payload_json TEXT NOT NULL DEFAULT '{}',
  acknowledged_at TEXT,
  FOREIGN KEY (device_id) REFERENCES james_devices_v21(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_james_device_events_v21_device_time
  ON james_device_events_v21(device_id, observed_at DESC);
CREATE INDEX IF NOT EXISTS idx_james_device_events_v21_severity_time
  ON james_device_events_v21(severity, observed_at DESC);

CREATE TABLE IF NOT EXISTS james_device_commands_v21 (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id TEXT NOT NULL,
  command_type TEXT NOT NULL,
  params_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending_approval',
  requested_by TEXT NOT NULL,
  approved_by TEXT,
  approved_at TEXT,
  executed_at TEXT,
  result_json TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT,
  FOREIGN KEY (device_id) REFERENCES james_devices_v21(id) ON DELETE CASCADE,
  CHECK (status IN ('pending_approval','approved','rejected','queued','executed','failed','expired','cancelled'))
);
CREATE INDEX IF NOT EXISTS idx_james_device_commands_v21_status_time
  ON james_device_commands_v21(status, created_at);
