-- Add primary_concern to user_preferences for One Bad Day
-- onboarding personalization
ALTER TABLE user_preferences
  ADD COLUMN IF NOT EXISTS primary_concern TEXT
  CHECK (
    primary_concern IS NULL OR
    primary_concern IN (
      'medications',
      'appointments',
      'emergency',
      'coordination'
    )
  );
