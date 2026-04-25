-- Add mode preference to user_preferences
ALTER TABLE user_preferences
  ADD COLUMN IF NOT EXISTS mode text
  CHECK (mode IN ('self', 'caregiver'));

-- Add profile metadata to care_profiles
ALTER TABLE care_profiles
  ADD COLUMN IF NOT EXISTS is_self boolean NOT NULL DEFAULT false;

ALTER TABLE care_profiles
  ADD COLUMN IF NOT EXISTS relationship text
  CHECK (relationship IN (
    'parent', 'spouse', 'sibling', 'child', 'friend', 'other', 'self'
  ));
