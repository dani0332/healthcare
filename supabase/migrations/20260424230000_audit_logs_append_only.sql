-- Drop any existing UPDATE or DELETE policies on audit_logs
-- that could conflict with the append-only policies below
DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE tablename = 'audit_logs'
    AND cmd IN ('UPDATE', 'DELETE')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON audit_logs', pol.policyname);
  END LOOP;
END;
$$;

-- Prevent any modification or deletion of audit log entries
CREATE POLICY "No updates on audit_logs"
  ON audit_logs
  FOR UPDATE
  USING (false);

CREATE POLICY "No deletes on audit_logs"
  ON audit_logs
  FOR DELETE
  USING (false);
