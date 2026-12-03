-- Apply AFTER 09_moderation.sql. Assumes users.id is INTEGER.
-- Back up PostgreSQL before running. Safe to re-run after successful completion.
BEGIN;

CREATE TABLE IF NOT EXISTS ban_appeals (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 50 AND 2000),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  admin_response TEXT
);

-- Max one outstanding appeal per account. Concurrent requests cannot bypass this.
CREATE UNIQUE INDEX IF NOT EXISTS uq_ban_appeals_pending_user
  ON ban_appeals(user_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_ban_appeals_status_created
  ON ban_appeals(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ban_appeals_user_created
  ON ban_appeals(user_id, created_at DESC);

COMMIT;
