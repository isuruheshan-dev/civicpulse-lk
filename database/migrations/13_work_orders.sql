-- Phase 7: apply after the existing moderation, appeal and authentication migrations.
BEGIN;
CREATE TABLE IF NOT EXISTS work_orders (
 id BIGSERIAL PRIMARY KEY,
 issue_id INTEGER NOT NULL UNIQUE REFERENCES issues(id),
 officer_id INTEGER NOT NULL REFERENCES users(id),
 stage TEXT NOT NULL CHECK (stage IN ('pending_review','revision_requested','budget_required','approved','in_progress','cancelled')),
 current_revision INTEGER NOT NULL CHECK (current_revision > 0),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 started_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS work_order_inspections (
 id BIGSERIAL PRIMARY KEY,
 work_order_id BIGINT NOT NULL REFERENCES work_orders(id),
 revision INTEGER NOT NULL CHECK (revision > 0),
 officer_id INTEGER NOT NULL REFERENCES users(id),
 findings TEXT NOT NULL CHECK (char_length(findings) BETWEEN 30 AND 3000),
 severity TEXT NOT NULL CHECK (severity IN ('low','medium','high','critical')),
 workers INTEGER NOT NULL CHECK (workers BETWEEN 1 AND 1000),
 estimated_days INTEGER NOT NULL CHECK (estimated_days BETWEEN 1 AND 365),
 materials TEXT NOT NULL CHECK (char_length(materials) BETWEEN 3 AND 2000),
 proposed_solution TEXT NOT NULL CHECK (char_length(proposed_solution) BETWEEN 30 AND 3000),
 funding_required BOOLEAN NOT NULL,
 photo_url TEXT NOT NULL,
 photo_public_id TEXT NOT NULL,
 submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE(work_order_id,revision)
);
CREATE TABLE IF NOT EXISTS work_order_events (
 id BIGSERIAL PRIMARY KEY,
 work_order_id BIGINT NOT NULL REFERENCES work_orders(id),
 revision INTEGER NOT NULL,
 actor_id INTEGER NOT NULL REFERENCES users(id),
 action TEXT NOT NULL CHECK (action IN ('inspection_submitted','inspection_revised','plan_approved','revision_requested','cancelled','work_started')),
 note TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 FOREIGN KEY (work_order_id,revision) REFERENCES work_order_inspections(work_order_id,revision)
);
CREATE INDEX IF NOT EXISTS work_orders_officer_stage_idx ON work_orders(officer_id,stage);
CREATE INDEX IF NOT EXISTS work_order_events_order_idx ON work_order_events(work_order_id,id);
COMMIT;
