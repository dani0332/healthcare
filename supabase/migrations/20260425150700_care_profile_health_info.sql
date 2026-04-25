-- Add gender to care_profiles
ALTER TABLE care_profiles
  ADD COLUMN IF NOT EXISTS gender text
  CHECK (gender IN ('male', 'female', 'non-binary', 'prefer_not_to_say'));

-- Add date of birth if not already present
ALTER TABLE care_profiles
  ADD COLUMN IF NOT EXISTS date_of_birth date;

-- Add blood type if not already present  
ALTER TABLE care_profiles
  ADD COLUMN IF NOT EXISTS blood_type text
  CHECK (blood_type IN (
    'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'
  ));
