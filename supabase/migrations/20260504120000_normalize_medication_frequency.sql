-- Normalize frequency values to consistent title case
UPDATE medications SET frequency = 'Once daily' 
  WHERE LOWER(frequency) = 'once daily' 
  AND frequency != 'Once daily';

UPDATE medications SET frequency = 'Twice daily' 
  WHERE LOWER(frequency) = 'twice daily' 
  AND frequency != 'Twice daily';

UPDATE medications SET frequency = 'Three times daily' 
  WHERE LOWER(frequency) = 'three times daily' 
  AND frequency != 'Three times daily';

UPDATE medications SET frequency = 'Four times daily' 
  WHERE LOWER(frequency) = 'four times daily' 
  AND frequency != 'Four times daily';

-- Add CHECK constraint to enforce valid values going forward
ALTER TABLE medications
  ADD CONSTRAINT medications_frequency_check
  CHECK (
    frequency IS NULL OR
    frequency IN (
      'Once daily',
      'Twice daily', 
      'Three times daily',
      'Four times daily',
      'Every 8 hours',
      'Every 6 hours',
      'As needed',
      'Weekly',
      'Monthly'
    )
  );
