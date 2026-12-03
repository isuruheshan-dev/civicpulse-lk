-- Run after migration 16. Does not alter or remove existing profiles.
BEGIN;
CREATE UNIQUE INDEX IF NOT EXISTS workforce_temporary_active_identity_unique
ON workforce_people (
  lower(btrim(regexp_replace(name, '[[:space:]]+', ' ', 'g'))),
  lower(btrim(regexp_replace(job_title, '[[:space:]]+', ' ', 'g')))
)
WHERE kind = 'temporary' AND active = true;
COMMIT;
