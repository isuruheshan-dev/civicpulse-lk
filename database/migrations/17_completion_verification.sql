-- Apply after 16 and 16a. Existing issues and financial history remain intact.
BEGIN;
ALTER TABLE work_orders DROP CONSTRAINT IF EXISTS work_orders_stage_check;
ALTER TABLE work_orders ADD CONSTRAINT work_orders_stage_check CHECK(stage IN ('pending_review','revision_requested','budget_required','approved','in_progress','cancelled','awaiting_feedback','awaiting_final_review','closed'));
ALTER TABLE work_order_events DROP CONSTRAINT IF EXISTS work_order_events_action_check;
ALTER TABLE work_order_events ADD CONSTRAINT work_order_events_action_check CHECK(action IN ('inspection_submitted','inspection_revised','plan_approved','revision_requested','cancelled','work_started','budget_submitted','budget_revised','budget_approved','budget_rejected','budget_revision_requested','completion_submitted','citizen_feedback','completion_reopened','completion_closed'));
CREATE TABLE IF NOT EXISTS work_order_completions (
 id bigserial PRIMARY KEY, work_order_id bigint NOT NULL, inspection_revision integer NOT NULL,
 attempt integer NOT NULL CHECK(attempt>0), officer_id integer NOT NULL REFERENCES users(id),
 findings text NOT NULL CHECK(char_length(findings) BETWEEN 30 AND 3000),
 photo_url text NOT NULL, photo_public_id text NOT NULL,
 submitted_at timestamptz NOT NULL DEFAULT now(), feedback_due_at timestamptz NOT NULL DEFAULT (now()+interval '7 days'),
 citizen_id integer REFERENCES users(id), outcome text CHECK(outcome IN ('yes','partial','no')), rating integer CHECK(rating BETWEEN 1 AND 5), feedback text, feedback_at timestamptz,
 decision text CHECK(decision IN ('reopened','closed')), reviewed_by integer REFERENCES users(id), review_reason text, reviewed_at timestamptz,
 FOREIGN KEY(work_order_id,inspection_revision) REFERENCES work_order_inspections(work_order_id,revision),
 UNIQUE(work_order_id,inspection_revision,attempt),
 CHECK((feedback_at IS NULL AND citizen_id IS NULL AND outcome IS NULL AND rating IS NULL AND feedback IS NULL) OR (feedback_at IS NOT NULL AND citizen_id IS NOT NULL AND outcome IS NOT NULL AND rating IS NOT NULL AND feedback IS NOT NULL)),
 CHECK((decision IS NULL AND reviewed_by IS NULL AND review_reason IS NULL AND reviewed_at IS NULL) OR (decision IS NOT NULL AND reviewed_by IS NOT NULL AND reviewed_by<>officer_id AND review_reason IS NOT NULL AND reviewed_at IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS completion_one_open ON work_order_completions(work_order_id) WHERE decision IS NULL;
CREATE TABLE IF NOT EXISTS finance_reconciliations (
 work_order_id bigint PRIMARY KEY REFERENCES work_orders(id), completion_id bigint NOT NULL UNIQUE REFERENCES work_order_completions(id),
 authorized_cents bigint NOT NULL CHECK(authorized_cents>=0), paid_cents bigint NOT NULL CHECK(paid_cents>=0),
 released_cents bigint GENERATED ALWAYS AS (authorized_cents-paid_cents) STORED,
 closed_by integer NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(), CHECK(authorized_cents>=paid_cents)
);
-- Keep original approved budgets visible; on closure only paid expenditure remains committed.
CREATE OR REPLACE VIEW finance_order_balances AS
 SELECT w.id AS work_order_id,w.issue_id,w.officer_id,w.current_revision,w.stage,i.title,i.moderation_status,
 COALESCE(b.amount,0)::BIGINT AS base_cents,COALESCE(s.amount,0)::BIGINT AS supplement_cents,
 (CASE WHEN w.stage='closed' THEN COALESCE(e.paid,0) ELSE COALESCE(b.amount,0)+COALESCE(s.amount,0) END)::BIGINT AS committed_cents,
 COALESCE(e.held,0)::BIGINT AS claimed_cents,COALESCE(e.paid,0)::BIGINT AS paid_cents,
 (CASE WHEN w.stage='closed' THEN 0 ELSE COALESCE(b.amount,0)+COALESCE(s.amount,0)-COALESCE(e.held,0) END)::BIGINT AS claimable_cents
 FROM work_orders w JOIN issues i ON i.id=w.issue_id
 LEFT JOIN LATERAL(SELECT SUM(total_cents) AS amount FROM work_order_budgets WHERE work_order_id=w.id AND inspection_revision=w.current_revision AND status='approved' AND voided_at IS NULL)b ON TRUE
 LEFT JOIN LATERAL(SELECT SUM(amount_cents) AS amount FROM finance_supplements WHERE work_order_id=w.id AND inspection_revision=w.current_revision AND status='approved')s ON TRUE
 LEFT JOIN LATERAL(SELECT SUM(amount_cents) FILTER(WHERE status IN ('pending','verified','paid')) AS held,SUM(amount_cents) FILTER(WHERE status='paid') AS paid FROM finance_expenses WHERE work_order_id=w.id AND inspection_revision=w.current_revision)e ON TRUE;
COMMIT;
