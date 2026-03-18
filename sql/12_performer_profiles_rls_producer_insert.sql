-- =====================================================
-- MIGRATION: Allow producers to create external performer profiles
-- =====================================================
-- When a show producer adds a performer by name who has no Supabase auth
-- account, the service generates a random UUID as the user_id.  The existing
-- RLS policy "Users manage own performer profile" checks user_id = auth.uid(),
-- so an insert where user_id is a generated UUID (not the caller's auth.uid())
-- is blocked with "new row violates row-level security policy".
--
-- Fix: add an INSERT-only policy that allows any authenticated user with at
-- least the 'producer' role to create performer profiles.  Since the default
-- role for every new user is 'producer', this effectively allows any logged-in
-- user to create profiles on behalf of external performers.
--
-- Created: 2026-03-18
-- Dependencies: 04_performer_profiles.sql, 03_role_system.sql

CREATE POLICY "Producers can create performer profiles" ON public.performer_profiles
  FOR INSERT
  WITH CHECK (
    public.user_has_role_or_higher('producer')
  );
