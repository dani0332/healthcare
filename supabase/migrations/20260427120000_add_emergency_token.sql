-- Add high-entropy emergency access token to qr_visibility
ALTER TABLE qr_visibility
  ADD COLUMN IF NOT EXISTS emergency_token TEXT UNIQUE;

-- Index for fast token lookup
CREATE INDEX IF NOT EXISTS qr_visibility_emergency_token_idx 
  ON qr_visibility (emergency_token);
