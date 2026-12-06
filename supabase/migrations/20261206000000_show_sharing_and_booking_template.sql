-- =====================================================
-- SHOW SHARING, BOOKING MESSAGE TEMPLATE & PERFORMER RLS
-- =====================================================
-- 1. Add shows.booking_message_template
-- 2. Create public.show_shares + indexes + RLS
-- 3. Add SECURITY DEFINER helper & RPCs for show sharing
-- 4. Replace org-wide RLS with per-show role RLS on shows,
--    show_instances, show_instance_performers, performer_contact_log
-- 5. Add external performer UPDATE/DELETE RLS on performer_profiles

-- =====================================================
-- 1. BOOKING MESSAGE TEMPLATE ON SHOWS
-- =====================================================

ALTER TABLE public.shows
  ADD COLUMN IF NOT EXISTS booking_message_template TEXT;

-- =====================================================
-- 2. SHOW SHARES TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.show_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  show_id UUID NOT NULL REFERENCES public.shows(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'editor', 'viewer')),
  invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (show_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_show_shares_user_id
  ON public.show_shares(user_id);

CREATE INDEX IF NOT EXISTS idx_show_shares_show_id
  ON public.show_shares(show_id);

ALTER TABLE public.show_shares ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.show_shares TO authenticated;

-- =====================================================
-- 3. SECURITY DEFINER HELPER & RPCS
-- =====================================================

CREATE OR REPLACE FUNCTION public.get_user_show_role(
  user_uuid UUID,
  target_show_id UUID
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  share_role TEXT;
BEGIN
  IF user_uuid IS NULL OR target_show_id IS NULL THEN
    RETURN NULL;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.shows
    WHERE id = target_show_id
      AND created_by = user_uuid
  ) OR public.get_user_role(user_uuid) = 'admin' THEN
    RETURN 'owner';
  END IF;

  SELECT ss.role INTO share_role
  FROM public.show_shares ss
  WHERE ss.show_id = target_show_id
    AND ss.user_id = user_uuid
  LIMIT 1;

  RETURN share_role;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_shareable_org_users(
  target_org_id UUID
)
RETURNS TABLE (
  user_id UUID,
  email TEXT,
  org_role TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF target_org_id IS NULL
     OR NOT COALESCE(target_org_id = ANY(public.get_user_org_ids()), false) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;

  RETURN QUERY
  SELECT
    om.user_id,
    u.email::TEXT AS email,
    om.role::TEXT AS org_role
  FROM public.organization_members om
  JOIN auth.users u ON u.id = om.user_id
  WHERE om.org_id = target_org_id
    AND om.is_active = true
  ORDER BY u.email ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_show_shares_with_users(
  target_show_id UUID
)
RETURNS TABLE (
  id UUID,
  show_id UUID,
  user_id UUID,
  email TEXT,
  role TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
BEGIN
  IF public.get_user_show_role(auth.uid(), target_show_id) IS NULL THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;

  RETURN QUERY
  SELECT
    ss.id,
    ss.show_id,
    ss.user_id,
    u.email::TEXT AS email,
    ss.role::TEXT AS role,
    ss.created_at
  FROM public.show_shares ss
  JOIN auth.users u ON u.id = ss.user_id
  WHERE ss.show_id = target_show_id
  ORDER BY ss.created_at ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.share_show_by_email(
  target_show_id UUID,
  target_email TEXT,
  target_role TEXT
)
RETURNS TABLE (
  id UUID,
  show_id UUID,
  user_id UUID,
  email TEXT,
  role TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_caller_role TEXT;
  v_target_user_id UUID;
  v_show_owner_id UUID;
  v_share_id UUID;
BEGIN
  v_caller_role := public.get_user_show_role(auth.uid(), target_show_id);
  IF COALESCE(v_caller_role, '') NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;

  IF target_role IS NULL OR target_role NOT IN ('admin', 'editor', 'viewer') THEN
    RAISE EXCEPTION 'Invalid role: %', COALESCE(target_role, '<null>');
  END IF;

  SELECT u.id INTO v_target_user_id
  FROM auth.users u
  WHERE LOWER(u.email) = LOWER(TRIM(target_email))
  LIMIT 1;

  IF v_target_user_id IS NULL THEN
    RAISE EXCEPTION 'No user found with email %', TRIM(COALESCE(target_email, ''));
  END IF;

  SELECT s.created_by INTO v_show_owner_id
  FROM public.shows s
  WHERE s.id = target_show_id;

  IF v_show_owner_id IS NULL THEN
    RAISE EXCEPTION 'Show not found';
  END IF;

  IF v_target_user_id = v_show_owner_id THEN
    RAISE EXCEPTION 'Show creator already has owner access';
  END IF;

  INSERT INTO public.show_shares (show_id, user_id, role, invited_by)
  VALUES (target_show_id, v_target_user_id, target_role, auth.uid())
  ON CONFLICT (show_id, user_id) DO UPDATE
    SET role = EXCLUDED.role,
        invited_by = auth.uid(),
        updated_at = NOW()
  RETURNING public.show_shares.id INTO v_share_id;

  RETURN QUERY
  SELECT
    ss.id,
    ss.show_id,
    ss.user_id,
    u.email::TEXT AS email,
    ss.role::TEXT AS role,
    ss.created_at
  FROM public.show_shares ss
  JOIN auth.users u ON u.id = ss.user_id
  WHERE ss.id = v_share_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_user_show_role(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_shareable_org_users(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_show_shares_with_users(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.share_show_by_email(UUID, TEXT, TEXT) TO authenticated;

-- =====================================================
-- 4. PER-SHOW RLS POLICIES
-- =====================================================

-- shows (keep "Org members can insert shows" and "Admins can view all shows")
DROP POLICY IF EXISTS "Org members can view shows" ON public.shows;
DROP POLICY IF EXISTS "Org members can update shows" ON public.shows;
DROP POLICY IF EXISTS "Org members can delete shows" ON public.shows;

DROP POLICY IF EXISTS "Show collaborators can view shows" ON public.shows;
CREATE POLICY "Show collaborators can view shows" ON public.shows
  FOR SELECT USING (
    public.get_user_show_role(auth.uid(), id) IS NOT NULL
  );

DROP POLICY IF EXISTS "Show editors can update shows" ON public.shows;
CREATE POLICY "Show editors can update shows" ON public.shows
  FOR UPDATE USING (
    public.get_user_show_role(auth.uid(), id) IN ('owner', 'admin', 'editor')
  );

DROP POLICY IF EXISTS "Show owners and admins can delete shows" ON public.shows;
CREATE POLICY "Show owners and admins can delete shows" ON public.shows
  FOR DELETE USING (
    public.get_user_show_role(auth.uid(), id) IN ('owner', 'admin')
  );

-- show_instances
DROP POLICY IF EXISTS "Org members can view show instances" ON public.show_instances;
DROP POLICY IF EXISTS "Org members can insert show instances" ON public.show_instances;
DROP POLICY IF EXISTS "Org members can update show instances" ON public.show_instances;
DROP POLICY IF EXISTS "Org members can delete show instances" ON public.show_instances;

DROP POLICY IF EXISTS "Show collaborators can view show instances" ON public.show_instances;
CREATE POLICY "Show collaborators can view show instances" ON public.show_instances
  FOR SELECT USING (
    public.get_user_show_role(auth.uid(), show_id) IS NOT NULL
  );

DROP POLICY IF EXISTS "Show editors can insert show instances" ON public.show_instances;
CREATE POLICY "Show editors can insert show instances" ON public.show_instances
  FOR INSERT WITH CHECK (
    created_by = auth.uid()
    AND public.get_user_show_role(auth.uid(), show_id) IN ('owner', 'admin', 'editor')
  );

DROP POLICY IF EXISTS "Show editors can update show instances" ON public.show_instances;
CREATE POLICY "Show editors can update show instances" ON public.show_instances
  FOR UPDATE USING (
    public.get_user_show_role(auth.uid(), show_id) IN ('owner', 'admin', 'editor')
  );

DROP POLICY IF EXISTS "Show editors can delete show instances" ON public.show_instances;
CREATE POLICY "Show editors can delete show instances" ON public.show_instances
  FOR DELETE USING (
    public.get_user_show_role(auth.uid(), show_id) IN ('owner', 'admin', 'editor')
  );

-- show_instance_performers (keep "Performers view own bookings")
DROP POLICY IF EXISTS "Org members view performers" ON public.show_instance_performers;
DROP POLICY IF EXISTS "Org members manage performers" ON public.show_instance_performers;

DROP POLICY IF EXISTS "Show collaborators view performers" ON public.show_instance_performers;
CREATE POLICY "Show collaborators view performers" ON public.show_instance_performers
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.show_instances si
      WHERE si.id = show_instance_performers.show_instance_id
        AND public.get_user_show_role(auth.uid(), si.show_id) IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "Show editors manage performers" ON public.show_instance_performers;
CREATE POLICY "Show editors manage performers" ON public.show_instance_performers
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.show_instances si
      WHERE si.id = show_instance_performers.show_instance_id
        AND public.get_user_show_role(auth.uid(), si.show_id) IN ('owner', 'admin', 'editor')
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.show_instances si
      WHERE si.id = show_instance_performers.show_instance_id
        AND public.get_user_show_role(auth.uid(), si.show_id) IN ('owner', 'admin', 'editor')
    )
  );

-- performer_contact_log
DROP POLICY IF EXISTS "Org members can view contact logs" ON public.performer_contact_log;
DROP POLICY IF EXISTS "Org members can insert contact logs" ON public.performer_contact_log;

DROP POLICY IF EXISTS "Show collaborators can view contact logs" ON public.performer_contact_log;
CREATE POLICY "Show collaborators can view contact logs" ON public.performer_contact_log
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.show_instances si
      WHERE si.id = performer_contact_log.show_instance_id
        AND public.get_user_show_role(auth.uid(), si.show_id) IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "Show editors can insert contact logs" ON public.performer_contact_log;
CREATE POLICY "Show editors can insert contact logs" ON public.performer_contact_log
  FOR INSERT WITH CHECK (
    contacted_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.show_instances si
      WHERE si.id = performer_contact_log.show_instance_id
        AND public.get_user_show_role(auth.uid(), si.show_id) IN ('owner', 'admin', 'editor')
    )
  );

-- show_shares
DROP POLICY IF EXISTS "Show collaborators can view show shares" ON public.show_shares;
CREATE POLICY "Show collaborators can view show shares" ON public.show_shares
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.get_user_show_role(auth.uid(), show_id) IN ('owner', 'admin')
  );

DROP POLICY IF EXISTS "Show owners and admins can insert show shares" ON public.show_shares;
CREATE POLICY "Show owners and admins can insert show shares" ON public.show_shares
  FOR INSERT WITH CHECK (
    public.get_user_show_role(auth.uid(), show_id) IN ('owner', 'admin')
  );

DROP POLICY IF EXISTS "Show owners and admins can update show shares" ON public.show_shares;
CREATE POLICY "Show owners and admins can update show shares" ON public.show_shares
  FOR UPDATE USING (
    public.get_user_show_role(auth.uid(), show_id) IN ('owner', 'admin')
  );

DROP POLICY IF EXISTS "Show owners and admins can delete show shares" ON public.show_shares;
CREATE POLICY "Show owners and admins can delete show shares" ON public.show_shares
  FOR DELETE USING (
    public.get_user_show_role(auth.uid(), show_id) IN ('owner', 'admin')
  );

-- =====================================================
-- 5. EXTERNAL PERFORMER UPDATE / DELETE RLS
-- =====================================================

DROP POLICY IF EXISTS "Org members can update external performer profiles" ON public.performer_profiles;
CREATE POLICY "Org members can update external performer profiles" ON public.performer_profiles
  FOR UPDATE USING (
    (user_id IS NULL AND ARRAY_LENGTH(public.get_user_org_ids(), 1) > 0)
    OR user_id = auth.uid()
    OR public.get_user_role(auth.uid()) = 'admin'
  );

DROP POLICY IF EXISTS "Org members can delete external performer profiles" ON public.performer_profiles;
CREATE POLICY "Org members can delete external performer profiles" ON public.performer_profiles
  FOR DELETE USING (
    (user_id IS NULL AND ARRAY_LENGTH(public.get_user_org_ids(), 1) > 0)
    OR public.get_user_role(auth.uid()) = 'admin'
  );
