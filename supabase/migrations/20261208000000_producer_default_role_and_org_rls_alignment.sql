-- =====================================================
-- Migration: Restore producer global role, default role trigger,
-- admin_assign_user_role RPC, org member/invite RPCs, and RLS hardening
-- =====================================================

-- 1. Restore 'producer' in user_roles and role_audit_log check constraints
ALTER TABLE public.user_roles DROP CONSTRAINT IF EXISTS user_roles_role_check;
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_role_check
    CHECK (role IN ('admin', 'moderator', 'producer', 'performer'));

ALTER TABLE public.user_roles DROP CONSTRAINT IF EXISTS user_roles_check;
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_check
    CHECK (assigned_by != user_id OR role IN ('producer', 'performer'));

ALTER TABLE public.role_audit_log DROP CONSTRAINT IF EXISTS role_audit_log_new_role_check;
ALTER TABLE public.role_audit_log ADD CONSTRAINT role_audit_log_new_role_check
    CHECK (new_role IN ('admin', 'moderator', 'producer', 'performer')) NOT VALID;

-- 2. Update assign_default_role() to create default org, producer-admin membership,
--    AND insert 'producer' into public.user_roles
CREATE OR REPLACE FUNCTION public.assign_default_role()
RETURNS TRIGGER AS $$
DECLARE
    new_org_id UUID;
    org_name TEXT;
BEGIN
    org_name := COALESCE(split_part(NEW.email, '@', 1), 'user') || '''s Organization';

    BEGIN
        INSERT INTO public.organizations (name, description, created_by)
        VALUES (org_name, 'Default organization', NEW.id)
        RETURNING id INTO new_org_id;
    EXCEPTION WHEN unique_violation THEN
        org_name := org_name || ' ' || LEFT(NEW.id::TEXT, 8);
        INSERT INTO public.organizations (name, description, created_by)
        VALUES (org_name, 'Default organization', NEW.id)
        RETURNING id INTO new_org_id;
    END;

    INSERT INTO public.organization_members (org_id, user_id, role)
    VALUES (new_org_id, NEW.id, 'producer-admin');

    IF NOT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = NEW.id AND is_active = true
    ) THEN
        INSERT INTO public.user_roles (user_id, role, assigned_by, notes, is_active)
        VALUES (NEW.id, 'producer', NEW.id, 'Default role assigned at registration', true);
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3. Backfill existing active organization_members lacking an active user_roles row
INSERT INTO public.user_roles (user_id, role, assigned_by, notes, is_active)
SELECT DISTINCT om.user_id, 'producer', om.user_id, 'Backfilled producer role from active org membership', true
FROM public.organization_members om
LEFT JOIN public.user_roles ur
    ON ur.user_id = om.user_id AND ur.is_active = true
WHERE om.is_active = true
  AND ur.id IS NULL;

-- 4. Update get_admin_users() to fall back to 'producer' instead of 'performer'
CREATE OR REPLACE FUNCTION public.get_admin_users()
RETURNS TABLE (
    user_id UUID,
    email TEXT,
    role TEXT,
    created_at TIMESTAMPTZ,
    last_sign_in_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF public.get_user_role(auth.uid()) != 'admin' THEN
        RAISE EXCEPTION 'Permission denied: admin role required';
    END IF;

    RETURN QUERY
    SELECT
        u.id AS user_id,
        u.email::TEXT AS email,
        COALESCE(ur.role, 'producer')::TEXT AS role,
        u.created_at,
        u.last_sign_in_at
    FROM auth.users u
    LEFT JOIN public.user_roles ur
        ON ur.user_id = u.id AND ur.is_active = true
    ORDER BY u.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_admin_users() TO authenticated;

-- 5. Create admin_assign_user_role RPC
CREATE OR REPLACE FUNCTION public.admin_assign_user_role(
    target_user_id UUID,
    new_role TEXT,
    role_notes TEXT DEFAULT NULL
)
RETURNS public.user_roles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    inserted_row public.user_roles;
    target_email TEXT;
    new_org_id UUID;
    org_name TEXT;
BEGIN
    IF public.get_user_role(auth.uid()) != 'admin' THEN
        RAISE EXCEPTION 'Permission denied: admin role required';
    END IF;

    IF new_role NOT IN ('admin', 'moderator', 'producer', 'performer') THEN
        RAISE EXCEPTION 'Invalid role: %', new_role;
    END IF;

    IF target_user_id = auth.uid() AND new_role != 'admin' THEN
        RAISE EXCEPTION 'Cannot demote yourself from admin role';
    END IF;

    UPDATE public.user_roles
    SET is_active = false
    WHERE user_id = target_user_id AND is_active = true;

    INSERT INTO public.user_roles (user_id, role, assigned_by, notes, is_active)
    VALUES (target_user_id, new_role, auth.uid(), role_notes, true)
    RETURNING * INTO inserted_row;

    IF new_role = 'producer' AND NOT EXISTS (
        SELECT 1 FROM public.organization_members
        WHERE user_id = target_user_id AND is_active = true
    ) THEN
        SELECT email INTO target_email
        FROM auth.users
        WHERE id = target_user_id;

        org_name := COALESCE(split_part(target_email, '@', 1), 'user') || '''s Organization';

        BEGIN
            INSERT INTO public.organizations (name, description, created_by)
            VALUES (org_name, 'Default organization', target_user_id)
            RETURNING id INTO new_org_id;
        EXCEPTION WHEN unique_violation THEN
            org_name := org_name || ' ' || LEFT(target_user_id::TEXT, 8);
            INSERT INTO public.organizations (name, description, created_by)
            VALUES (org_name, 'Default organization', target_user_id)
            RETURNING id INTO new_org_id;
        END;

        INSERT INTO public.organization_members (org_id, user_id, role)
        VALUES (new_org_id, target_user_id, 'producer-admin');
    END IF;

    RETURN inserted_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_assign_user_role(UUID, TEXT, TEXT) TO authenticated;

-- 6. Harden organization_members RLS policies
DROP POLICY IF EXISTS "Creator can insert initial membership" ON public.organization_members;
CREATE POLICY "Creator can insert initial membership" ON public.organization_members
    FOR INSERT WITH CHECK (
        user_id = auth.uid()
        AND EXISTS (
            SELECT 1 FROM public.organizations o
            WHERE o.id = org_id AND o.created_by = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Admins can manage org members" ON public.organization_members;
CREATE POLICY "Admins can manage org members" ON public.organization_members
    FOR ALL USING (public.get_user_role(auth.uid()) = 'admin')
    WITH CHECK (public.get_user_role(auth.uid()) = 'admin');

-- 7. Harden org_invitations RLS policies
DROP POLICY IF EXISTS "Users can view invitations by token" ON public.org_invitations;
DROP POLICY IF EXISTS "Users can view own invitations" ON public.org_invitations;
CREATE POLICY "Users can view own invitations" ON public.org_invitations
    FOR SELECT USING (LOWER(invited_email) = LOWER(auth.email()));

DROP POLICY IF EXISTS "Admins can manage all invitations" ON public.org_invitations;
CREATE POLICY "Admins can manage all invitations" ON public.org_invitations
    FOR ALL USING (public.get_user_role(auth.uid()) = 'admin')
    WITH CHECK (public.get_user_role(auth.uid()) = 'admin');

-- 8. Create get_org_members_with_users RPC
CREATE OR REPLACE FUNCTION public.get_org_members_with_users(target_org_id UUID)
RETURNS TABLE (
    id UUID,
    org_id UUID,
    user_id UUID,
    email TEXT,
    role TEXT,
    is_active BOOLEAN,
    joined_at TIMESTAMPTZ,
    invited_by UUID,
    created_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT (
        target_org_id = ANY(public.get_user_org_ids())
        OR public.get_user_role(auth.uid()) = 'admin'
    ) THEN
        RAISE EXCEPTION 'Permission denied';
    END IF;

    RETURN QUERY
    SELECT
        om.id,
        om.org_id,
        om.user_id,
        u.email::TEXT AS email,
        om.role,
        om.is_active,
        om.joined_at,
        om.invited_by,
        om.created_at,
        om.updated_at
    FROM public.organization_members om
    LEFT JOIN auth.users u ON u.id = om.user_id
    WHERE om.org_id = target_org_id
      AND om.is_active = true
    ORDER BY om.joined_at ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_org_members_with_users(UUID) TO authenticated;

-- 9. Create accept_org_invitation RPC
CREATE OR REPLACE FUNCTION public.accept_org_invitation(invite_token TEXT)
RETURNS public.organization_members
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    inv RECORD;
    member_row public.organization_members;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT * INTO inv
    FROM public.org_invitations
    WHERE token = invite_token
      AND status = 'pending'
    LIMIT 1;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invitation not found or no longer pending';
    END IF;

    IF inv.expires_at < now() THEN
        UPDATE public.org_invitations
        SET status = 'expired'
        WHERE id = inv.id;
        RAISE EXCEPTION 'Invitation has expired';
    END IF;

    IF LOWER(inv.invited_email) != LOWER(auth.email()) THEN
        RAISE EXCEPTION 'Invitation email does not match signed-in user';
    END IF;

    INSERT INTO public.organization_members (org_id, user_id, role, is_active, invited_by)
    VALUES (inv.org_id, auth.uid(), inv.role, true, inv.invited_by)
    ON CONFLICT (org_id, user_id) DO UPDATE
        SET role = EXCLUDED.role,
            is_active = true,
            invited_by = COALESCE(EXCLUDED.invited_by, public.organization_members.invited_by),
            updated_at = now()
    RETURNING * INTO member_row;

    UPDATE public.org_invitations
    SET status = 'accepted',
        accepted_at = now()
    WHERE id = inv.id;

    RETURN member_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.accept_org_invitation(TEXT) TO authenticated;
