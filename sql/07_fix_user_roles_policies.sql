-- ==========================================
-- FIX USER_ROLES RLS POLICIES TO AVOID 500s
-- ==========================================
-- Problem: Existing policies on public.user_roles reference the same table
-- via subqueries inside the USING clause. This can cause recursive evaluation
-- under RLS and manifest as 500 errors from PostgREST/Supabase REST.
--
-- Fix: Replace self-referential policies with function-based checks that use
-- SECURITY DEFINER functions (defined in 03_role_system.sql) to determine
-- admin/moderator privileges without recursively querying user_roles under RLS.
-- ==========================================

-- Safety first: make sure functions exist (created in 03_role_system.sql)
--   - public.get_user_role(user_uuid uuid DEFAULT auth.uid())
--   - public.user_has_role_or_higher(required_role varchar, user_uuid uuid DEFAULT auth.uid())
-- These are SECURITY DEFINER and owned by postgres, so they can evaluate
-- without being blocked by RLS on user_roles.

-- Drop problematic policies if they exist
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'user_roles'
      AND policyname = 'Admins can manage roles'
  ) THEN
    EXECUTE 'DROP POLICY "Admins can manage roles" ON public.user_roles';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'user_roles'
      AND policyname = 'Moderators can view some roles'
  ) THEN
    EXECUTE 'DROP POLICY "Moderators can view some roles" ON public.user_roles';
  END IF;
END $$;

-- Re-create admin policy using function-based check (no self-reference)
CREATE POLICY "Admins can manage roles" ON public.user_roles
  FOR ALL
  USING (public.user_has_role_or_higher('admin'));

-- Re-create moderator read policy with function-based check
CREATE POLICY "Moderators can view some roles" ON public.user_roles
  FOR SELECT
  USING (
    public.user_has_role_or_higher('moderator')
    AND role IN ('producer', 'performer')
  );

-- Note: Keep the existing policy allowing users to view their own role:
--   CREATE POLICY "Users can view own role" ON public.user_roles
--     FOR SELECT USING (user_id = auth.uid());
-- If it was missing for any reason, uncomment and run:
-- CREATE POLICY "Users can view own role" ON public.user_roles
--   FOR SELECT USING (user_id = auth.uid());

-- Verification: list policies after update
-- SELECT * FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_roles';

-- After applying, retry REST call like:
-- GET /rest/v1/user_roles?select=role&user_id=eq.<uuid>&is_active=eq.true
-- It should return 200 with data (if the JWT user matches) or 200 with [] if not authorized,
-- not 500.

