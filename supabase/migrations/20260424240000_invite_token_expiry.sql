-- Add expiry to care circle invites
ALTER TABLE public.care_circle_members
  ADD COLUMN IF NOT EXISTS invite_expires_at timestamptz;
ALTER TABLE public.care_circle_members
  ADD COLUMN IF NOT EXISTS invite_accepted boolean NOT NULL DEFAULT false;

-- Members already connected to a user are treated as accepted
UPDATE public.care_circle_members
SET invite_accepted = true
WHERE user_id IS NOT NULL;

-- Pending rows without a prior expiry: give a fresh 48h window at migration time
UPDATE public.care_circle_members
SET invite_expires_at = COALESCE(
  invite_expires_at,
  now() + interval '48 hours'
)
WHERE status = 'pending' AND user_id IS NULL;
