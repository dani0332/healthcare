ALTER TABLE care_profiles
  ADD COLUMN IF NOT EXISTS zip_code TEXT,
  ADD COLUMN IF NOT EXISTS care_situation TEXT;

-- Constrain care_situation to valid enum values
ALTER TABLE care_profiles
  ADD CONSTRAINT care_situation_values
  CHECK (
    care_situation IS NULL OR
    care_situation IN ('independent', 'family', 'professional', 'facility')
  );

-- Constrain zip_code to US 5-digit format
ALTER TABLE care_profiles
  ADD CONSTRAINT zip_code_format
  CHECK (
    zip_code IS NULL OR
    zip_code ~ '^\d{5}$'
  );
