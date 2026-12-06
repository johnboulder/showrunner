-- Ensure performer_profiles.user_id is nullable (for external performers without auth accounts)
-- and show_instance_performers.performance_time exists.
-- Safe and idempotent if 20260318000000 / 20260318020000 were marked applied in history without running.

ALTER TABLE public.performer_profiles
  ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE public.performer_profiles
  DROP CONSTRAINT IF EXISTS performer_profiles_user_id_fkey;

ALTER TABLE public.performer_profiles
  ADD CONSTRAINT performer_profiles_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
    NOT VALID;

ALTER TABLE public.performer_profiles
  VALIDATE CONSTRAINT performer_profiles_user_id_fkey;

ALTER TABLE public.show_instance_performers
  ADD COLUMN IF NOT EXISTS performance_time TEXT DEFAULT '8m';
