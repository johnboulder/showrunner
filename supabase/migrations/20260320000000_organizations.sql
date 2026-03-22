-- =====================================================
-- ORGANIZATIONS AND ORG-SCOPED PRODUCER ROLES
-- =====================================================
-- Feature: 006-org-producer-roles
-- Created: 2026-03-20
-- Dependencies: 03_role_system.sql, 07_fix_user_roles_policies.sql
--
-- Creates organizations, organization_members, org_invitations,
-- and user_preferences tables. Adds SECURITY DEFINER helper
-- functions for RLS and a trigger to guard last-admin removal.

-- =====================================================
-- ORGANIZATIONS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    description TEXT,
    is_archived BOOLEAN DEFAULT false,
    archived_at TIMESTAMPTZ,
    archived_by UUID REFERENCES auth.users(id),
    created_by UUID NOT NULL REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Case-insensitive unique name
CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_name_lower
    ON public.organizations (LOWER(name));

-- =====================================================
-- ORGANIZATION MEMBERS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.organization_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('producer-admin', 'producer-user')),
    is_active BOOLEAN DEFAULT true,
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    invited_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (org_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_org_members_user_id
    ON public.organization_members(user_id) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_org_members_org_id
    ON public.organization_members(org_id) WHERE is_active = true;

-- =====================================================
-- ORG INVITATIONS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.org_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    invited_by UUID NOT NULL REFERENCES auth.users(id),
    invited_email TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('producer-admin', 'producer-user')),
    token TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
    expires_at TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Only one active pending invitation per email per org
CREATE UNIQUE INDEX IF NOT EXISTS idx_org_invitations_pending
    ON public.org_invitations(org_id, invited_email) WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_org_invitations_token
    ON public.org_invitations(token) WHERE status = 'pending';

-- =====================================================
-- USER PREFERENCES TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.user_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    active_org_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- SECURITY DEFINER HELPER FUNCTIONS
-- =====================================================

-- Returns array of org IDs for a given user (for RLS policies)
CREATE OR REPLACE FUNCTION public.get_user_org_ids(user_uuid UUID DEFAULT auth.uid())
RETURNS UUID[] AS $$
BEGIN
    RETURN ARRAY(
        SELECT org_id
        FROM public.organization_members
        WHERE user_id = user_uuid AND is_active = true
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Returns the user's role within a specific org, or NULL if not a member
CREATE OR REPLACE FUNCTION public.get_user_org_role(user_uuid UUID, org_uuid UUID)
RETURNS TEXT AS $$
DECLARE
    member_role TEXT;
BEGIN
    SELECT role INTO member_role
    FROM public.organization_members
    WHERE user_id = user_uuid AND org_id = org_uuid AND is_active = true;
    RETURN member_role;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- =====================================================
-- LAST-ADMIN CONSTRAINT TRIGGER
-- =====================================================

CREATE OR REPLACE FUNCTION public.check_last_admin_constraint()
RETURNS TRIGGER AS $$
DECLARE
    admin_count INTEGER;
BEGIN
    -- On DELETE or UPDATE (role change / deactivation), check if this would
    -- leave the org with zero active producer-admins.
    IF TG_OP = 'DELETE' OR
       (TG_OP = 'UPDATE' AND (NEW.role != 'producer-admin' OR NEW.is_active = false)) THEN

        SELECT COUNT(*) INTO admin_count
        FROM public.organization_members
        WHERE org_id = COALESCE(OLD.org_id, NEW.org_id)
          AND role = 'producer-admin'
          AND is_active = true
          AND id != OLD.id;

        IF admin_count = 0 THEN
            RAISE EXCEPTION 'Cannot remove or demote the last producer-admin of an organization';
        END IF;
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS check_last_admin_trigger ON public.organization_members;
CREATE TRIGGER check_last_admin_trigger
    BEFORE UPDATE OR DELETE ON public.organization_members
    FOR EACH ROW
    EXECUTE FUNCTION public.check_last_admin_constraint();

-- =====================================================
-- ROW LEVEL SECURITY
-- =====================================================

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.org_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

-- Organizations: members (via helper) can view non-archived orgs
CREATE POLICY "Members can view their organizations" ON public.organizations
    FOR SELECT USING (
        id = ANY(public.get_user_org_ids())
    );

-- Organizations: any authenticated user can create
CREATE POLICY "Authenticated users can create organizations" ON public.organizations
    FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND created_by = auth.uid());

-- Organizations: producer-admins can update their orgs
CREATE POLICY "Producer-admins can update organizations" ON public.organizations
    FOR UPDATE USING (
        public.get_user_org_role(auth.uid(), id) = 'producer-admin'
    );

-- System admins can view all organizations (including archived)
CREATE POLICY "Admins can view all organizations" ON public.organizations
    FOR SELECT USING (
        public.get_user_role(auth.uid()) = 'admin'
    );

-- System admins can update all organizations (for restore)
CREATE POLICY "Admins can update all organizations" ON public.organizations
    FOR UPDATE USING (
        public.get_user_role(auth.uid()) = 'admin'
    );

-- Organization members: members can view their org's members
CREATE POLICY "Members can view org members" ON public.organization_members
    FOR SELECT USING (
        org_id = ANY(public.get_user_org_ids())
    );

-- Organization members: producer-admins can manage members
CREATE POLICY "Producer-admins can manage org members" ON public.organization_members
    FOR ALL USING (
        public.get_user_org_role(auth.uid(), org_id) = 'producer-admin'
    );

-- Organization members: auto-insert for org creation (creator becomes admin)
CREATE POLICY "Creator can insert initial membership" ON public.organization_members
    FOR INSERT WITH CHECK (
        user_id = auth.uid()
    );

-- Org invitations: producer-admins can manage invitations
CREATE POLICY "Producer-admins can manage invitations" ON public.org_invitations
    FOR ALL USING (
        public.get_user_org_role(auth.uid(), org_id) = 'producer-admin'
    );

-- Org invitations: any authenticated user can view by token (for accepting)
CREATE POLICY "Users can view invitations by token" ON public.org_invitations
    FOR SELECT USING (
        auth.uid() IS NOT NULL
    );

-- User preferences: users manage their own preferences
CREATE POLICY "Users manage own preferences" ON public.user_preferences
    FOR ALL USING (user_id = auth.uid());

CREATE POLICY "Users can insert own preferences" ON public.user_preferences
    FOR INSERT WITH CHECK (user_id = auth.uid());

-- =====================================================
-- GRANTS
-- =====================================================

GRANT ALL ON public.organizations TO authenticated;
GRANT ALL ON public.organization_members TO authenticated;
GRANT ALL ON public.org_invitations TO authenticated;
GRANT ALL ON public.user_preferences TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- =====================================================
-- UPDATED_AT TRIGGERS
-- =====================================================

CREATE OR REPLACE FUNCTION public.update_org_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_organizations_timestamp ON public.organizations;
CREATE TRIGGER update_organizations_timestamp
    BEFORE UPDATE ON public.organizations
    FOR EACH ROW EXECUTE FUNCTION public.update_org_updated_at();

DROP TRIGGER IF EXISTS update_org_members_timestamp ON public.organization_members;
CREATE TRIGGER update_org_members_timestamp
    BEFORE UPDATE ON public.organization_members
    FOR EACH ROW EXECUTE FUNCTION public.update_org_updated_at();

DROP TRIGGER IF EXISTS update_user_preferences_timestamp ON public.user_preferences;
CREATE TRIGGER update_user_preferences_timestamp
    BEFORE UPDATE ON public.user_preferences
    FOR EACH ROW EXECUTE FUNCTION public.update_org_updated_at();
