-- Apply after 15_finance_management.sql. All money is simulated LKR cents.
BEGIN;
CREATE TABLE IF NOT EXISTS workforce_lock(id integer PRIMARY KEY CHECK(id=1));
INSERT INTO workforce_lock VALUES(1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS workforce_people(
 id bigserial PRIMARY KEY, user_id integer UNIQUE REFERENCES users(id),
 name text NOT NULL, job_title text NOT NULL, kind text NOT NULL CHECK(kind IN ('permanent','temporary')),
 base_cents bigint NOT NULL DEFAULT 0 CHECK(base_cents BETWEEN 0 AND 10000000000),
 allowance_cents bigint NOT NULL DEFAULT 0 CHECK(allowance_cents BETWEEN 0 AND 10000000000),
 hourly_cents bigint NOT NULL DEFAULT 0 CHECK(hourly_cents BETWEEN 0 AND 10000000000),
 active boolean NOT NULL DEFAULT true, created_by integer NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(),
 CHECK((kind='permanent' AND user_id IS NOT NULL AND base_cents>0 AND hourly_cents=0) OR (kind='temporary' AND user_id IS NULL AND base_cents=0 AND allowance_cents=0 AND hourly_cents>0))
);
CREATE TABLE IF NOT EXISTS workforce_team_members(
 id bigserial PRIMARY KEY, work_order_id bigint NOT NULL, inspection_revision integer NOT NULL,
 person_id bigint NOT NULL REFERENCES workforce_people(id), added_by integer NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(work_order_id,inspection_revision) REFERENCES work_order_inspections(work_order_id,revision),
 UNIQUE(work_order_id,inspection_revision,person_id)
);
CREATE TABLE IF NOT EXISTS workforce_attendance(
 id bigserial PRIMARY KEY, member_id bigint NOT NULL REFERENCES workforce_team_members(id), person_id bigint NOT NULL REFERENCES workforce_people(id),
 work_date date NOT NULL, hours integer NOT NULL CHECK(hours BETWEEN 1 AND 16), hourly_cents bigint NOT NULL CHECK(hourly_cents BETWEEN 0 AND 10000000000),
 estimated_cents bigint GENERATED ALWAYS AS (hours * hourly_cents) STORED,
 note text NOT NULL, submitted_by integer NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')), reviewed_by integer REFERENCES users(id), review_reason text, reviewed_at timestamptz,
 CHECK((status='pending' AND reviewed_by IS NULL AND review_reason IS NULL AND reviewed_at IS NULL) OR (status<>'pending' AND reviewed_by IS NOT NULL AND reviewed_by<>submitted_by AND review_reason IS NOT NULL AND reviewed_at IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS workforce_attendance_day_unique ON workforce_attendance(person_id,work_date) WHERE status<>'rejected';
CREATE TABLE IF NOT EXISTS payroll_allocations(
 id bigserial PRIMARY KEY, amount_cents bigint NOT NULL CHECK(amount_cents BETWEEN 1 AND 10000000000), reference text NOT NULL UNIQUE, note text NOT NULL, created_by integer NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS payroll_statements(
 id bigserial PRIMARY KEY, person_id bigint NOT NULL REFERENCES workforce_people(id), period date NOT NULL CHECK(EXTRACT(DAY FROM period)=1),
 base_cents bigint NOT NULL CHECK(base_cents BETWEEN 1 AND 10000000000), allowance_cents bigint NOT NULL CHECK(allowance_cents BETWEEN 0 AND 10000000000),
 overtime_cents bigint NOT NULL CHECK(overtime_cents BETWEEN 0 AND 10000000000),
 gross_cents bigint GENERATED ALWAYS AS (base_cents+allowance_cents+overtime_cents) STORED,
 note text NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','paid')),
 created_by integer NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(), reviewed_by integer REFERENCES users(id), review_reason text, reviewed_at timestamptz,
 paid_by integer REFERENCES users(id), payment_reference text UNIQUE, paid_at timestamptz,
 CHECK((status='pending' AND reviewed_by IS NULL AND review_reason IS NULL AND reviewed_at IS NULL) OR (status<>'pending' AND reviewed_by IS NOT NULL AND reviewed_by<>created_by AND review_reason IS NOT NULL AND reviewed_at IS NOT NULL)),
 CHECK((status='paid' AND paid_by IS NOT NULL AND paid_by<>reviewed_by AND payment_reference IS NOT NULL AND paid_at IS NOT NULL) OR (status<>'paid' AND paid_by IS NULL AND payment_reference IS NULL AND paid_at IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS payroll_one_live_period ON payroll_statements(person_id,period) WHERE status<>'rejected';
CREATE TABLE IF NOT EXISTS workforce_events(
 id bigserial PRIMARY KEY, actor_id integer NOT NULL REFERENCES users(id), action text NOT NULL, entity_type text NOT NULL, entity_id bigint NOT NULL, note text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE OR REPLACE VIEW payroll_balance AS
 SELECT a.allocated_cents,p.reserved_cents,p.paid_cents,(a.allocated_cents-p.reserved_cents-p.paid_cents)::bigint AS available_cents
 FROM (SELECT COALESCE(SUM(amount_cents),0)::bigint AS allocated_cents FROM payroll_allocations)a
 CROSS JOIN (SELECT COALESCE(SUM(gross_cents) FILTER(WHERE status='approved'),0)::bigint AS reserved_cents,COALESCE(SUM(gross_cents) FILTER(WHERE status='paid'),0)::bigint AS paid_cents FROM payroll_statements)p;
COMMIT;
