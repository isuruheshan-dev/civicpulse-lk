-- Run ONCE after taking a backup of the CivicPulse PostgreSQL database.
-- Assumes existing users.id and issues.id are INTEGER/SERIAL primary keys.
BEGIN;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS ban_reason TEXT,
  ADD COLUMN IF NOT EXISTS banned_at TIMESTAMPTZ;

ALTER TABLE issues
  ADD COLUMN IF NOT EXISTS moderation_status TEXT NOT NULL DEFAULT 'visible',
  ADD COLUMN IF NOT EXISTS moderation_reason TEXT,
  ADD COLUMN IF NOT EXISTS moderated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS moderated_by INTEGER REFERENCES users(id);

-- Constraint guard is idempotent, unlike a bare ADD CONSTRAINT.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'issues_moderation_status_check'
      AND conrelid = 'issues'::regclass
  ) THEN
    ALTER TABLE issues ADD CONSTRAINT issues_moderation_status_check
      CHECK (moderation_status IN ('visible', 'hidden'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS moderation_actions (
  id BIGSERIAL PRIMARY KEY,
  admin_id INTEGER NOT NULL REFERENCES users(id),
  target_user_id INTEGER REFERENCES users(id),
  issue_id INTEGER REFERENCES issues(id) ON DELETE SET NULL,
  action TEXT NOT NULL CHECK (action IN ('hide_issue', 'restore_issue', 'ban_user', 'unban_user')),
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_issues_moderation_status ON issues(moderation_status);
CREATE INDEX IF NOT EXISTS idx_moderation_actions_issue ON moderation_actions(issue_id);
CREATE INDEX IF NOT EXISTS idx_moderation_actions_user ON moderation_actions(target_user_id);
COMMIT;
