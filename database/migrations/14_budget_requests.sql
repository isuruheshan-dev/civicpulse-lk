-- Apply after 13_work_orders.sql. All amounts are integer LKR cents.
BEGIN;
CREATE TABLE IF NOT EXISTS work_order_budgets (
 id BIGSERIAL PRIMARY KEY,
 work_order_id BIGINT NOT NULL REFERENCES work_orders(id),
 inspection_revision INTEGER NOT NULL,
 revision INTEGER NOT NULL CHECK (revision > 0),
 officer_id INTEGER NOT NULL REFERENCES users(id),
 justification TEXT NOT NULL CHECK (char_length(justification) BETWEEN 30 AND 2000),
 total_cents BIGINT NOT NULL CHECK (total_cents BETWEEN 1 AND 10000000000),
 evidence_url TEXT NOT NULL,
 evidence_public_id TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','revision_requested')),
 submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 reviewed_by INTEGER REFERENCES users(id),
 review_reason TEXT,
 reviewed_at TIMESTAMPTZ,
 voided_at TIMESTAMPTZ,
 FOREIGN KEY (work_order_id,inspection_revision) REFERENCES work_order_inspections(work_order_id,revision),
 UNIQUE (work_order_id,inspection_revision,revision),
 CHECK ((status='pending' AND reviewed_by IS NULL AND review_reason IS NULL AND reviewed_at IS NULL) OR (status<>'pending' AND reviewed_by IS NOT NULL AND review_reason IS NOT NULL AND reviewed_at IS NOT NULL AND reviewed_by<>officer_id))
);
CREATE UNIQUE INDEX IF NOT EXISTS work_order_budgets_live_idx ON work_order_budgets(work_order_id,inspection_revision) WHERE status IN ('pending','approved') AND voided_at IS NULL;
CREATE TABLE IF NOT EXISTS work_order_budget_items (
 id BIGSERIAL PRIMARY KEY,
 budget_id BIGINT NOT NULL REFERENCES work_order_budgets(id),
 category TEXT NOT NULL CHECK (category IN ('labor','materials','equipment','transport','other')),
 description TEXT NOT NULL CHECK (char_length(description) BETWEEN 3 AND 160),
 quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 100000),
 unit TEXT NOT NULL CHECK (char_length(unit) BETWEEN 1 AND 30),
 unit_cost_cents BIGINT NOT NULL CHECK (unit_cost_cents BETWEEN 1 AND 10000000000),
 line_total_cents BIGINT GENERATED ALWAYS AS (quantity::BIGINT * unit_cost_cents) STORED,
 reference TEXT NOT NULL CHECK (char_length(reference) BETWEEN 3 AND 120)
);
CREATE INDEX IF NOT EXISTS work_order_budget_items_budget_idx ON work_order_budget_items(budget_id,id);
ALTER TABLE work_order_events DROP CONSTRAINT IF EXISTS work_order_events_action_check;
ALTER TABLE work_order_events ADD CONSTRAINT work_order_events_action_check CHECK (action IN ('inspection_submitted','inspection_revised','plan_approved','revision_requested','cancelled','work_started','budget_submitted','budget_revised','budget_approved','budget_rejected','budget_revision_requested'));
COMMIT;
