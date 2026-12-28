-- Automatic incident records derived from security events.
CREATE TABLE IF NOT EXISTS james_security_incidents_v21 (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  site_id TEXT NOT NULL,
  device_id TEXT,
  event_id INTEGER,
  severity TEXT NOT NULL,
  incident_type TEXT NOT NULL,
  summary TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  acknowledged_at TEXT,
  acknowledged_by TEXT,
  FOREIGN KEY (site_id) REFERENCES james_sites_v21(id) ON DELETE CASCADE,
  FOREIGN KEY (device_id) REFERENCES james_devices_v21(id) ON DELETE SET NULL,
  FOREIGN KEY (event_id) REFERENCES james_device_events_v21(id) ON DELETE SET NULL,
  CHECK (severity IN ('warning','critical')),
  CHECK (status IN ('open','acknowledged','resolved'))
);
CREATE INDEX IF NOT EXISTS idx_james_security_incidents_v21_site_status_time
  ON james_security_incidents_v21(site_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_james_security_incidents_v21_severity_time
  ON james_security_incidents_v21(severity,created_at DESC);
