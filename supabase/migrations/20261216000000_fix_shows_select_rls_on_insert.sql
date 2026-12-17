-- =====================================================
-- Migration: Fix public.shows SELECT RLS during INSERT ... RETURNING *
-- and backfill any users lacking an active default organization
-- =====================================================

-- 1. Short-circuit created_by = auth.uid() in "Show collaborators can view shows"
--    so INSERT ... RETURNING * evaluates against the in-memory NEW tuple without
--    invoking the VOLATILE get_user_show_role() subquery against public.shows.
DROP POLICY IF EXISTS "Show collaborators can view shows" ON public.shows;
CREATE POLICY "Show collaborators can view shows" ON public.shows
  FOR SELECT USING (
    created_by = auth.uid()
    OR public.get_user_show_role(auth.uid(), id) IS NOT NULL
  );

-- 2. Idempotent backfill for any auth.users lacking an active organization_members row
DO $$
DECLARE
  u RECORD;
  new_org_id UUID;
  org_name TEXT;
BEGIN
  FOR u IN
    SELECT au.id, au.email
    FROM auth.users au
    WHERE NOT EXISTS (
      SELECT 1
      FROM public.organization_members om
      WHERE om.user_id = au.id
        AND om.is_active = true
    )
  LOOP
    org_name := COALESCE(NULLIF(split_part(u.email, '@', 1), ''), 'user') || '''s Organization';

    BEGIN
      INSERT INTO public.organizations (name, description, created_by)
      VALUES (org_name, 'Default organization', u.id)
      RETURNING id INTO new_org_id;
    EXCEPTION WHEN unique_violation THEN
      org_name := org_name || ' ' || LEFT(u.id::TEXT, 8);
      INSERT INTO public.organizations (name, description, created_by)
      VALUES (org_name, 'Default organization', u.id)
      RETURNING id INTO new_org_id;
    END;

    INSERT INTO public.organization_members (org_id, user_id, role, is_active)
    VALUES (new_org_id, u.id, 'producer-admin', true);

    IF NOT EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = u.id
        AND ur.is_active = true
    ) THEN
      INSERT INTO public.user_roles (user_id, role, assigned_by, notes, is_active)
      VALUES (u.id, 'producer', u.id, 'Backfilled producer role for user without active org', true);
    END IF;
  END LOOP;
END $$;
