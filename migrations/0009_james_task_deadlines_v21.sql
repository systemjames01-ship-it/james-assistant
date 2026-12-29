-- Add explicit deadlines to persistent tasks. Existing tasks remain valid.
ALTER TABLE james_tasks_v21 ADD COLUMN due_at TEXT;
CREATE INDEX IF NOT EXISTS idx_james_tasks_v21_due
ON james_tasks_v21 (session_id, status, due_at);
