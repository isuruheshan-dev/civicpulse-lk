-- Phase 9. Apply AFTER migration 14. All money is simulated LKR cents.
BEGIN;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK(role IN ('citizen','admin','field_officer','finance_officer'));
CREATE TABLE IF NOT EXISTS finance_fund_lock(id INTEGER PRIMARY KEY CHECK(id=1));
INSERT INTO finance_fund_lock VALUES(1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS finance_allocations(
 id BIGSERIAL PRIMARY KEY, amount_cents BIGINT NOT NULL CHECK(amount_cents BETWEEN 1 AND 10000000000),
 reference TEXT NOT NULL UNIQUE, note TEXT NOT NULL, created_by INTEGER NOT NULL REFERENCES users(id), created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS finance_supplements(
 id BIGSERIAL PRIMARY KEY, work_order_id BIGINT NOT NULL REFERENCES work_orders(id), inspection_revision INTEGER NOT NULL,
 officer_id INTEGER NOT NULL REFERENCES users(id), amount_cents BIGINT NOT NULL CHECK(amount_cents BETWEEN 1 AND 10000000000),
 reason TEXT NOT NULL, reference TEXT NOT NULL, evidence_url TEXT NOT NULL, evidence_public_id TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 reviewed_by INTEGER REFERENCES users(id), review_reason TEXT, reviewed_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 FOREIGN KEY(work_order_id,inspection_revision) REFERENCES work_order_inspections(work_order_id,revision),
 CHECK((status='pending' AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_reason IS NULL) OR (status<>'pending' AND reviewed_by IS NOT NULL AND reviewed_by<>officer_id AND reviewed_at IS NOT NULL AND review_reason IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS finance_one_pending_supplement ON finance_supplements(work_order_id) WHERE status='pending';
CREATE TABLE IF NOT EXISTS finance_expenses(
 id BIGSERIAL PRIMARY KEY, work_order_id BIGINT NOT NULL REFERENCES work_orders(id), inspection_revision INTEGER NOT NULL,
 officer_id INTEGER NOT NULL REFERENCES users(id), category TEXT NOT NULL CHECK(category IN ('labor','materials','equipment','transport','other')),
 amount_cents BIGINT NOT NULL CHECK(amount_cents BETWEEN 1 AND 10000000000), supplier TEXT NOT NULL, invoice_ref TEXT NOT NULL,
 description TEXT NOT NULL, evidence_url TEXT NOT NULL, evidence_public_id TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','rejected','paid')),
 reviewed_by INTEGER REFERENCES users(id), review_reason TEXT, reviewed_at TIMESTAMPTZ,
 paid_by INTEGER REFERENCES users(id), payment_reference TEXT UNIQUE, paid_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 FOREIGN KEY(work_order_id,inspection_revision) REFERENCES work_order_inspections(work_order_id,revision),
 CHECK((status='pending' AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_reason IS NULL) OR (status<>'pending' AND reviewed_by IS NOT NULL AND reviewed_by<>officer_id AND reviewed_at IS NOT NULL AND review_reason IS NOT NULL)),
 CHECK((status='paid' AND paid_by IS NOT NULL AND paid_by<>officer_id AND payment_reference IS NOT NULL AND paid_at IS NOT NULL) OR (status<>'paid' AND paid_by IS NULL AND payment_reference IS NULL AND paid_at IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS finance_invoice_unique ON finance_expenses(lower(btrim(supplier)),lower(btrim(invoice_ref))) WHERE status<>'rejected';
CREATE INDEX IF NOT EXISTS finance_expenses_order_idx ON finance_expenses(work_order_id,id);
CREATE INDEX IF NOT EXISTS finance_supplements_order_idx ON finance_supplements(work_order_id,id);
CREATE TABLE IF NOT EXISTS finance_events(
 id BIGSERIAL PRIMARY KEY, actor_id INTEGER NOT NULL REFERENCES users(id), action TEXT NOT NULL,
 entity_type TEXT NOT NULL, entity_id BIGINT NOT NULL, note TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE OR REPLACE VIEW finance_order_balances AS
 SELECT w.id AS work_order_id,w.issue_id,w.officer_id,w.current_revision,w.stage,i.title,i.moderation_status,
 COALESCE(b.amount,0)::BIGINT AS base_cents,COALESCE(s.amount,0)::BIGINT AS supplement_cents,
 (COALESCE(b.amount,0)+COALESCE(s.amount,0))::BIGINT AS committed_cents,
 COALESCE(e.held,0)::BIGINT AS claimed_cents,COALESCE(e.paid,0)::BIGINT AS paid_cents,
 (COALESCE(b.amount,0)+COALESCE(s.amount,0)-COALESCE(e.held,0))::BIGINT AS claimable_cents
 FROM work_orders w JOIN issues i ON i.id=w.issue_id
 LEFT JOIN LATERAL(SELECT SUM(total_cents) AS amount FROM work_order_budgets WHERE work_order_id=w.id AND inspection_revision=w.current_revision AND status='approved' AND voided_at IS NULL)b ON TRUE
 LEFT JOIN LATERAL(SELECT SUM(amount_cents) AS amount FROM finance_supplements WHERE work_order_id=w.id AND inspection_revision=w.current_revision AND status='approved')s ON TRUE
 LEFT JOIN LATERAL(SELECT SUM(amount_cents) FILTER(WHERE status IN ('pending','verified','paid')) AS held,SUM(amount_cents) FILTER(WHERE status='paid') AS paid FROM finance_expenses WHERE work_order_id=w.id AND inspection_revision=w.current_revision)e ON TRUE;
CREATE OR REPLACE VIEW finance_fund_balance AS
 SELECT a.allocated_cents,b.committed_cents,b.paid_cents,(b.committed_cents-b.paid_cents)::BIGINT AS reserved_cents,(a.allocated_cents-b.committed_cents)::BIGINT AS available_cents
 FROM (SELECT COALESCE(SUM(amount_cents),0)::BIGINT AS allocated_cents FROM finance_allocations)a
 CROSS JOIN (SELECT COALESCE(SUM(committed_cents),0)::BIGINT AS committed_cents,COALESCE(SUM(paid_cents),0)::BIGINT AS paid_cents FROM finance_order_balances)b;
-- Existing approved Phase 8 commitments are included automatically, even if the opening allocation is zero.
-- Serialize base-budget approvals and cancellations against finance operations.
CREATE OR REPLACE FUNCTION finance_guard_base_budget() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE available BIGINT;
BEGIN
 IF (NEW.status='approved' AND NEW.voided_at IS NULL AND (OLD.status<>'approved' OR OLD.voided_at IS NOT NULL)) THEN
  PERFORM id FROM finance_fund_lock WHERE id=1 FOR UPDATE;
  SELECT available_cents INTO available FROM finance_fund_balance;
  IF available<NEW.total_cents THEN RAISE EXCEPTION USING ERRCODE='P9001', MESSAGE='Insufficient allocated funds. Ask an administrator to allocate funds before approving this budget.'; END IF;
 ELSIF OLD.status='approved' AND OLD.voided_at IS NULL AND NEW.voided_at IS NOT NULL THEN
  PERFORM id FROM finance_fund_lock WHERE id=1 FOR UPDATE;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS finance_base_budget_guard ON work_order_budgets;
CREATE TRIGGER finance_base_budget_guard BEFORE UPDATE OF status,voided_at ON work_order_budgets FOR EACH ROW EXECUTE FUNCTION finance_guard_base_budget();
CREATE OR REPLACE FUNCTION finance_guard_start() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.stage='in_progress' AND OLD.stage<>'in_progress' AND EXISTS(SELECT 1 FROM work_order_inspections WHERE work_order_id=NEW.id AND revision=NEW.current_revision AND funding_required) THEN
  PERFORM id FROM finance_fund_lock WHERE id=1 FOR UPDATE;
  IF (SELECT available_cents FROM finance_fund_balance)<0 THEN RAISE EXCEPTION USING ERRCODE='P9001', MESSAGE='Existing commitments exceed allocated funds. Ask an administrator to allocate funds before starting funded work.'; END IF;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS finance_start_guard ON work_orders;
CREATE TRIGGER finance_start_guard BEFORE UPDATE OF stage ON work_orders FOR EACH ROW EXECUTE FUNCTION finance_guard_start();
COMMIT;
