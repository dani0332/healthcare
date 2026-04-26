ALTER TABLE medications
  ADD COLUMN IF NOT EXISTS refills_remaining integer
  CHECK (refills_remaining >= 0);
