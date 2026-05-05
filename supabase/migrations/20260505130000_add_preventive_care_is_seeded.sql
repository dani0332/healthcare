-- Add is_seeded column to distinguish engine-seeded from user-added screenings
ALTER TABLE preventive_care
ADD COLUMN IF NOT EXISTS is_seeded boolean NOT NULL DEFAULT false;

-- Mark all existing active records with care_type matching known rule names as seeded
UPDATE preventive_care
SET is_seeded = true
WHERE care_type IN (
  'Annual physical exam',
  'Dental cleaning',
  'Vision exam',
  'Blood pressure screening',
  'Cholesterol screening',
  'Diabetes screening',
  'Colorectal cancer screening',
  'Mammogram',
  'Cervical cancer screening (Pap/HPV)',
  'Bone density scan (DEXA)',
  'Lung cancer screening (LDCT)',
  'Abdominal aortic aneurysm screening',
  'Prostate cancer screening discussion',
  'Flu vaccine',
  'COVID-19 booster',
  'Tdap/Td booster',
  'Shingles vaccine (Shingrix)',
  'Pneumococcal vaccine',
  'Skin cancer exam',
  'Hearing exam'
);
