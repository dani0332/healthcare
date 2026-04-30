-- Terms acceptances table for legal audit trail
CREATE TABLE IF NOT EXISTS terms_acceptances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  terms_version TEXT NOT NULL,
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_address TEXT,
  user_agent TEXT
);

-- Index for fast lookup by user
CREATE INDEX IF NOT EXISTS terms_acceptances_user_id_idx
  ON terms_acceptances (user_id);

-- Index for version lookup
CREATE INDEX IF NOT EXISTS terms_acceptances_version_idx
  ON terms_acceptances (user_id, terms_version);

-- Enable RLS
ALTER TABLE terms_acceptances ENABLE ROW LEVEL SECURITY;

-- Users can only read their own acceptances
CREATE POLICY "Users can view own terms acceptances"
  ON terms_acceptances FOR SELECT
  USING (auth.uid() = user_id);

-- Users can only insert their own acceptances
CREATE POLICY "Users can insert own terms acceptances"
  ON terms_acceptances FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- No updates or deletes (append-only legal record)
CREATE POLICY "No updates to terms acceptances"
  ON terms_acceptances FOR UPDATE
  USING (false);

CREATE POLICY "No deletes to terms acceptances"
  ON terms_acceptances FOR DELETE
  USING (false);
