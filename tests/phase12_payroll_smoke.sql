-- OPTIONAL LOCAL DEMO ONLY. All inserted fixture rows are rolled back.
-- Requires one active permanent field officer profile, an admin, and a finance officer.
-- Run the ENTIRE file in pgAdmin; if any error occurs, execute ROLLBACK separately.
BEGIN;
DO $$
DECLARE person workforce_people%ROWTYPE; admin_id integer; finance_id integer; demo_period date; award_id bigint; result payroll_statements%ROWTYPE;
BEGIN
 PERFORM id FROM workforce_lock WHERE id=1 FOR UPDATE;
 SELECT p.* INTO person FROM workforce_people p JOIN users u ON u.id=p.user_id
 WHERE p.kind='permanent' AND p.active AND u.role='field_officer' AND NOT u.is_banned ORDER BY p.id LIMIT 1;
 SELECT id INTO admin_id FROM users WHERE role='admin' AND NOT is_banned ORDER BY id LIMIT 1;
 SELECT id INTO finance_id FROM users WHERE role='finance_officer' AND NOT is_banned ORDER BY id LIMIT 1;
 IF person.id IS NULL OR admin_id IS NULL OR finance_id IS NULL THEN RAISE EXCEPTION 'Create an active permanent field officer profile, an admin and a finance officer first'; END IF;
 SELECT d::date INTO demo_period FROM generate_series('2000-01-01'::timestamp,'2001-12-01'::timestamp,interval '1 month') d
 WHERE NOT EXISTS(SELECT 1 FROM performance_targets t WHERE t.officer_id=person.user_id AND t.period=d::date)
 AND NOT EXISTS(SELECT 1 FROM payroll_statements s WHERE s.person_id=person.id AND s.period=d::date) ORDER BY d LIMIT 1;
 IF demo_period IS NULL THEN RAISE EXCEPTION 'No unused historical fixture month found'; END IF;
 INSERT INTO performance_targets(officer_id,period,target_points,note,set_by) VALUES(person.user_id,demo_period,5,'Temporary rollback-only test target',admin_id);
 INSERT INTO performance_evaluations(officer_id,period,target_points,quality_score,metrics,components,case_snapshot,audit_snapshot,score_bps,bonus_bps,review_note,reviewed_by)
 VALUES(person.user_id,demo_period,5,90,'{"closed":2,"points":5}'::jsonb,'{}'::jsonb,'[]'::jsonb,'[]'::jsonb,8950,1790,'Temporary rollback-only award fixture',admin_id) RETURNING id INTO award_id;
 INSERT INTO payroll_statements(person_id,period,base_cents,allowance_cents,overtime_cents,bonus_cents,note,created_by)
 VALUES(person.id,demo_period,5000000,500000,400000,1,'Temporary rollback-only payroll fixture',finance_id) RETURNING * INTO result;
 IF result.bonus_cents<>895000 OR result.gross_cents<>6795000 OR result.performance_evaluation_id<>award_id THEN RAISE EXCEPTION 'Performance payroll smoke test failed: bonus %, gross %',result.bonus_cents,result.gross_cents; END IF;
 RAISE NOTICE 'PASS: Rs. 8,950 bonus, Rs. 67,950 gross salary; client bonus overridden. All fixture rows will be rolled back.';
END $$;
ROLLBACK;
