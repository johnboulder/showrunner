-- =====================================================
-- MIGRATION: Make performer_profiles.user_id nullable
-- =====================================================
-- When a show producer adds an external performer by name (someone who does not
-- have a Supabase auth account), we must create a performer_profiles row for
-- them.  The original schema had user_id as NOT NULL REFERENCES auth.users(id),
-- which means any generated UUID that is not a real auth user causes a FK
-- violation.  This migration relaxes that constraint so external performers can
-- be stored with a non-null but non-FK-constrained user_id, or null when we
-- have no associated auth user at all.
--
-- Created: 2026-03-18
-- Dependencies: 04_performer_profiles.sql

-- Drop the FK constraint and NOT NULL requirement
ALTER TABLE public.performer_profiles
  ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE public.performer_profiles
  DROP CONSTRAINT IF EXISTS performer_profiles_user_id_fkey;

-- Re-add the constraint as optional: only enforce FK when user_id IS NOT NULL.
-- This allows rows where user_id IS NULL (truly external performers).
-- Rows with a non-null user_id that matches a real auth user still maintain
-- referential integrity via the new partial check.
ALTER TABLE public.performer_profiles
  ADD CONSTRAINT performer_profiles_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
    NOT VALID;  -- NOT VALID skips back-fill check; future inserts are still enforced

-- Validate only for rows that already have a user_id (existing data)
ALTER TABLE public.performer_profiles
  VALIDATE CONSTRAINT performer_profiles_user_id_fkey;
