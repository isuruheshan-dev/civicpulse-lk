-- Run AFTER 09_moderation.sql and 10_ban_appeals.sql in the EXISTING CivicPulse DB.
-- Back up the database before applying. Safe to re-run after success.
-- A ban_version identifies an individual ban incident, not an appeal or login session.
BEGIN;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS ban_version INTEGER NOT NULL DEFAULT 0;

ALTER TABLE ban_appeals
  ADD COLUMN IF NOT EXISTS ban_version INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ban_reason_at_submission TEXT;

-- Legacy users currently banned are assigned an initial incident number.
-- For users already unbanned, old appeals remain in historical incident 0.
UPDATE users
SET ban_version = 1
WHERE is_banned = TRUE AND ban_version = 0;

-- Attach legacy appeals submitted AFTER the present ban started to that ban.
-- A prior APPROVED appeal is older than the new banned_at timestamp and
-- therefore remains in historical incident 0, not the current incident.
UPDATE ban_appeals AS a
SET ban_version = u.ban_version,
    ban_reason_at_submission = COALESCE(a.ban_reason_at_submission, u.ban_reason)
FROM users AS u
WHERE a.user_id = u.id
  AND u.is_banned = TRUE
  AND u.banned_at IS NOT NULL
  AND a.created_at >= u.banned_at
  AND a.ban_version = 0;

-- Replace account-wide pending limit with a per-ban pending limit.
DROP INDEX IF EXISTS uq_ban_appeals_pending_user;
CREATE UNIQUE INDEX IF NOT EXISTS uq_ban_appeals_pending_ban
  ON ban_appeals(user_id, ban_version)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_ban_appeals_user_ban_recent
  ON ban_appeals(user_id, ban_version, id DESC);

COMMIT;
