-- CivicPulse LK migration #12: run ONLY after existing migrations 09, 10, 11.
-- Back up database first. Existing accounts remain login-capable.
BEGIN;
-- The one-time legacy backfill only runs on first installation.
-- IMPORTANT: existing accounts are grandfathered as 'verified' without proving ownership.
-- For a production migration of untrusted accounts, require them to verify first.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='users' AND column_name='email_verified_at'
  ) THEN
    ALTER TABLE users ADD COLUMN email_verified_at TIMESTAMPTZ;
    UPDATE users SET email_verified_at = CURRENT_TIMESTAMP WHERE email_verified_at IS NULL;
  END IF;
END $$;
ALTER TABLE users ADD COLUMN IF NOT EXISTS session_version INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS auth_action_tokens (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('verify_email','reset_password')),
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_auth_action_tokens_user_purpose
  ON auth_action_tokens (user_id, purpose, created_at DESC);
COMMIT;
