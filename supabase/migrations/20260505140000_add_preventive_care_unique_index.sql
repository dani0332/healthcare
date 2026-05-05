-- Prevent duplicate seeded screenings per profile (race condition guard)
CREATE UNIQUE INDEX IF NOT EXISTS preventive_care_seeded_unique
ON preventive_care (profile_id, care_type)
WHERE is_seeded = true AND is_active = true;
