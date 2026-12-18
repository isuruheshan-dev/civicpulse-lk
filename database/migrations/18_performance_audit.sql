-- Apply after 17_completion_verification.sql. No actual salary payments.
BEGIN;
CREATE TABLE IF NOT EXISTS performance_targets (
 officer_id integer NOT NULL REFERENCES users(id), period date NOT NULL CHECK(EXTRACT(DAY FROM period)=1),
 target_points integer NOT NULL CHECK(target_points BETWEEN 1 AND 1000),
 note text NOT NULL CHECK(char_length(note) BETWEEN 10 AND 1500),
 set_by integer NOT NULL REFERENCES users(id) CHECK(set_by<>officer_id), set_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(officer_id,period)
);
CREATE TABLE IF NOT EXISTS performance_evaluations (
 id bigserial PRIMARY KEY, officer_id integer NOT NULL REFERENCES users(id), period date NOT NULL,
 target_points integer NOT NULL CHECK(target_points BETWEEN 1 AND 1000),
 quality_score integer CHECK(quality_score BETWEEN 0 AND 100),
 metrics jsonb NOT NULL, components jsonb NOT NULL, case_snapshot jsonb NOT NULL, audit_snapshot jsonb NOT NULL,
 score_bps integer NOT NULL CHECK(score_bps BETWEEN 0 AND 10000), bonus_bps integer NOT NULL CHECK(bonus_bps BETWEEN 0 AND 2000),
 review_note text NOT NULL CHECK(char_length(review_note) BETWEEN 10 AND 1500),
 reviewed_by integer NOT NULL REFERENCES users(id) CHECK(reviewed_by<>officer_id), reviewed_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(officer_id,period), FOREIGN KEY(officer_id,period) REFERENCES performance_targets(officer_id,period),
 CHECK(bonus_bps=0 OR (score_bps>=7000 AND bonus_bps=round(score_bps*0.2)))
);
CREATE TABLE IF NOT EXISTS performance_events (
 id bigserial PRIMARY KEY, officer_id integer NOT NULL REFERENCES users(id), period date NOT NULL,
 actor_id integer NOT NULL REFERENCES users(id), action text NOT NULL CHECK(action IN ('target_created','evaluation_finalized')),
 note text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS performance_completion_month_idx ON work_order_completions(officer_id,reviewed_at) WHERE decision='closed';
-- Preserve historical gross amounts: all existing statements receive zero bonus.
ALTER TABLE payroll_statements ADD COLUMN IF NOT EXISTS bonus_cents bigint NOT NULL DEFAULT 0 CHECK(bonus_cents BETWEEN 0 AND 2000000000);
ALTER TABLE payroll_statements ADD COLUMN IF NOT EXISTS performance_evaluation_id bigint REFERENCES performance_evaluations(id);
DROP VIEW IF EXISTS payroll_balance;
ALTER TABLE payroll_statements DROP COLUMN gross_cents;
ALTER TABLE payroll_statements ADD COLUMN gross_cents bigint GENERATED ALWAYS AS (base_cents+allowance_cents+overtime_cents+bonus_cents) STORED;
CREATE VIEW payroll_balance AS
 SELECT a.allocated_cents,p.reserved_cents,p.paid_cents,(a.allocated_cents-p.reserved_cents-p.paid_cents)::bigint AS available_cents
 FROM (SELECT COALESCE(SUM(amount_cents),0)::bigint AS allocated_cents FROM payroll_allocations)a
 CROSS JOIN (SELECT COALESCE(SUM(gross_cents) FILTER(WHERE status='approved'),0)::bigint AS reserved_cents,COALESCE(SUM(gross_cents) FILTER(WHERE status='paid'),0)::bigint AS paid_cents FROM payroll_statements)p;
-- Existing payroll creation acquires workforce_lock first. Calculate the snapshot in DB,
-- not from client-supplied bonus values. Rejected statements do not consume an award.
CREATE OR REPLACE FUNCTION performance_payroll_bonus() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE award performance_evaluations%ROWTYPE;
BEGIN
 PERFORM id FROM workforce_lock WHERE id=1 FOR UPDATE;
 NEW.bonus_cents:=0; NEW.performance_evaluation_id:=NULL;
 SELECT e.* INTO award FROM performance_evaluations e JOIN workforce_people p ON p.user_id=e.officer_id
 WHERE p.id=NEW.person_id AND e.period=NEW.period;
 IF FOUND THEN
   NEW.performance_evaluation_id:=award.id;
   NEW.bonus_cents:=round(NEW.base_cents::numeric*award.bonus_bps/10000)::bigint;
 END IF;
 IF NEW.base_cents+NEW.allowance_cents+NEW.overtime_cents+NEW.bonus_cents>10000000000 THEN
  RAISE EXCEPTION USING ERRCODE='P9012', MESSAGE='Gross salary including performance bonus exceeds supported range';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS performance_payroll_bonus_insert ON payroll_statements;
CREATE TRIGGER performance_payroll_bonus_insert BEFORE INSERT ON payroll_statements FOR EACH ROW EXECUTE FUNCTION performance_payroll_bonus();
-- Snapshots must not change when reviewing or paying salary statements.
CREATE OR REPLACE FUNCTION performance_payroll_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (NEW.person_id,NEW.period,NEW.base_cents,NEW.allowance_cents,NEW.overtime_cents,NEW.bonus_cents,NEW.performance_evaluation_id)
 IS DISTINCT FROM (OLD.person_id,OLD.period,OLD.base_cents,OLD.allowance_cents,OLD.overtime_cents,OLD.bonus_cents,OLD.performance_evaluation_id) THEN
  RAISE EXCEPTION USING ERRCODE='P9012', MESSAGE='Salary snapshots cannot be edited; reject and prepare a new statement';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS performance_payroll_immutable_update ON payroll_statements;
CREATE TRIGGER performance_payroll_immutable_update BEFORE UPDATE ON payroll_statements FOR EACH ROW EXECUTE FUNCTION performance_payroll_immutable();
COMMIT;
