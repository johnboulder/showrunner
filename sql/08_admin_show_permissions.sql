-- ==========================================
-- GRANT ADMINS PERMISSION TO CREATE SHOWS
-- ==========================================
-- Problem: Currently only users can create shows for themselves.
-- Admins should be able to create shows (for any user/on behalf of others).
--
-- Fix: Add a policy that allows admins to insert shows without the
-- user_id restriction.
-- ==========================================

-- Add policy allowing admins to create shows
CREATE POLICY "Admins can create shows" ON public.shows
  FOR INSERT
  WITH CHECK (
    public.user_has_role_or_higher('admin')
  );

-- Add policy allowing admins to view all shows
CREATE POLICY "Admins can view all shows" ON public.shows
  FOR SELECT
  USING (
    public.user_has_role_or_higher('admin')
  );

-- Add policy allowing admins to update all shows
CREATE POLICY "Admins can update all shows" ON public.shows
  FOR UPDATE
  USING (
    public.user_has_role_or_higher('admin')
  );

-- Add policy allowing admins to delete all shows
CREATE POLICY "Admins can delete all shows" ON public.shows
  FOR DELETE
  USING (
    public.user_has_role_or_higher('admin')
  );

-- Similarly for show_instances
CREATE POLICY "Admins can create show instances" ON public.show_instances
  FOR INSERT
  WITH CHECK (
    public.user_has_role_or_higher('admin')
  );

CREATE POLICY "Admins can view all show instances" ON public.show_instances
  FOR SELECT
  USING (
    public.user_has_role_or_higher('admin')
  );

CREATE POLICY "Admins can update all show instances" ON public.show_instances
  FOR UPDATE
  USING (
    public.user_has_role_or_higher('admin')
  );

CREATE POLICY "Admins can delete all show instances" ON public.show_instances
  FOR DELETE
  USING (
    public.user_has_role_or_higher('admin')
  );

-- Verification: list policies after update
-- SELECT schemaname, tablename, policyname, cmd
-- FROM pg_policies
-- WHERE schemaname = 'public'
-- AND tablename IN ('shows', 'show_instances')
-- ORDER BY tablename, cmd;

-- After applying, admins should be able to:
-- 1. Create shows with any user_id (POST /rest/v1/shows)
-- 2. View all shows (GET /rest/v1/shows)
-- 3. Update any show (PATCH /rest/v1/shows?id=eq.<uuid>)
-- 4. Delete any show (DELETE /rest/v1/shows?id=eq.<uuid>)

