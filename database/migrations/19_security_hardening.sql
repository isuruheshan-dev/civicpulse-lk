-- Safe to apply even if the email-only version of migration 19 already ran.
BEGIN;
ALTER TABLE users ALTER COLUMN email TYPE VARCHAR(254);
CREATE TABLE IF NOT EXISTS api_rate_limits (
 key text PRIMARY KEY,
 hits integer NOT NULL CHECK(hits>=0),
 expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS api_rate_limits_expiry_idx ON api_rate_limits(expires_at);

-- Stable internal IDs; never collect national IDs or personal contact data for this demo.
ALTER TABLE workforce_people ADD COLUMN IF NOT EXISTS worker_ref varchar(40);
UPDATE workforce_people SET worker_ref='CP-T-'||id WHERE kind='temporary' AND worker_ref IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS workforce_worker_ref_unique ON workforce_people(worker_ref) WHERE worker_ref IS NOT NULL;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='workforce_worker_ref_format' AND conrelid='workforce_people'::regclass) THEN
 ALTER TABLE workforce_people ADD CONSTRAINT workforce_worker_ref_format CHECK(
   (kind='temporary' AND worker_ref IS NOT NULL AND worker_ref ~ '^[A-Z0-9][A-Z0-9-]{2,39}$')
   OR (kind='permanent' AND worker_ref IS NULL));
 END IF;
END $$;

-- Enforce the new payroll sequencing for INSERT only; never recalculate old paid statements.
CREATE OR REPLACE FUNCTION phase13_payroll_gate() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE officer_role text; officer_id_value integer;
BEGIN
 PERFORM id FROM workforce_lock WHERE id=1 FOR UPDATE;
 IF NEW.period >= date_trunc('month',now() AT TIME ZONE 'Asia/Colombo')::date THEN
  RAISE EXCEPTION USING ERRCODE='P9012', MESSAGE='Payroll can only be prepared for an ended month';
 END IF;
 SELECT u.role,u.id INTO officer_role,officer_id_value FROM workforce_people p JOIN users u ON u.id=p.user_id WHERE p.id=NEW.person_id;
 IF officer_role='field_officer' AND NOT EXISTS(
 SELECT 1 FROM performance_evaluations WHERE officer_id=officer_id_value AND period=NEW.period) THEN
  RAISE EXCEPTION USING ERRCODE='P9012', MESSAGE='Finalize the field officer performance evaluation before preparing payroll';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS phase13_payroll_gate_insert ON payroll_statements;
CREATE TRIGGER phase13_payroll_gate_insert BEFORE INSERT ON payroll_statements FOR EACH ROW EXECUTE FUNCTION phase13_payroll_gate();

-- Old pending statements must not bypass the gate. Approved/paid history remains untouched.
CREATE OR REPLACE FUNCTION phase13_payroll_review_gate() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE officer_role text;
BEGIN
 IF OLD.status='pending' AND NEW.status='approved' THEN
  PERFORM id FROM workforce_lock WHERE id=1 FOR UPDATE;
  SELECT u.role INTO officer_role FROM workforce_people p JOIN users u ON u.id=p.user_id WHERE p.id=NEW.person_id;
  IF NEW.period >= date_trunc('month',now() AT TIME ZONE 'Asia/Colombo')::date OR
     (officer_role='field_officer' AND NEW.performance_evaluation_id IS NULL) THEN
   RAISE EXCEPTION USING ERRCODE='P9012', MESSAGE='Reject and reprepare outdated payroll after the month ends and evaluation is finalized';
  END IF;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS phase13_payroll_review_gate_update ON payroll_statements;
CREATE TRIGGER phase13_payroll_review_gate_update BEFORE UPDATE OF status ON payroll_statements FOR EACH ROW EXECUTE FUNCTION phase13_payroll_review_gate();

-- Support filtered visibility and ownership queries without changing old payloads.
CREATE INDEX IF NOT EXISTS phase13_issues_visible_idx ON issues(moderation_status,id);
CREATE INDEX IF NOT EXISTS phase13_assignments_issue_idx ON assignments(issue_id,id DESC);
CREATE INDEX IF NOT EXISTS phase13_history_issue_idx ON issue_status_history(issue_id,id);
COMMIT;
