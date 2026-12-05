-- =====================================================
-- MIGRATE PRODUCERS TO ORGANIZATIONS
-- =====================================================
-- Feature: 006-org-producer-roles
-- Created: 2026-03-20
-- Dependencies: 13_organizations.sql, 14_performer_contact_log.sql
--
-- Steps:
-- 1. Add org_id column to shows (nullable initially)
-- 2. For each existing producer, create a default organization
-- 3. Assign all their shows to the new org
-- 4. Make org_id NOT NULL
-- 5. Rename user_id → created_by on shows and show_instances
-- 6. Update user_roles CHECK to remove 'producer'
-- 7. Update RLS policies for org-based access
-- 8. Add position column to show_instance_performers if missing

-- =====================================================
-- STEP 1: Add org_id to shows
-- =====================================================

ALTER TABLE public.shows ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE;

-- =====================================================
-- STEP 2: Create default orgs and migrate shows
-- =====================================================

DO $$
DECLARE
    producer_record RECORD;
    new_org_id UUID;
    user_email TEXT;
BEGIN
    -- For each user with an active 'producer' role
    FOR producer_record IN
        SELECT DISTINCT ur.user_id
        FROM public.user_roles ur
        WHERE ur.role = 'producer' AND ur.is_active = true
    LOOP
        -- Get user email for org name
        SELECT email INTO user_email
        FROM auth.users
        WHERE id = producer_record.user_id;

        -- Create a default organization
        INSERT INTO public.organizations (name, created_by)
        VALUES (
            COALESCE(user_email, producer_record.user_id::text) || '''s Organization',
            producer_record.user_id
        )
        RETURNING id INTO new_org_id;

        -- Add user as producer-admin
        INSERT INTO public.organization_members (org_id, user_id, role)
        VALUES (new_org_id, producer_record.user_id, 'producer-admin');

        -- Assign all their shows to this org
        UPDATE public.shows
        SET org_id = new_org_id
        WHERE user_id = producer_record.user_id AND org_id IS NULL;
    END LOOP;
END $$;

-- Handle any shows that weren't assigned (edge case: show owner has no producer role)
DO $$
DECLARE
    orphan_record RECORD;
    new_org_id UUID;
    user_email TEXT;
BEGIN
    FOR orphan_record IN
        SELECT DISTINCT user_id
        FROM public.shows
        WHERE org_id IS NULL
    LOOP
        SELECT email INTO user_email
        FROM auth.users
        WHERE id = orphan_record.user_id;

        -- Create org if the user doesn't have one yet
        SELECT om.org_id INTO new_org_id
        FROM public.organization_members om
        WHERE om.user_id = orphan_record.user_id AND om.is_active = true
        LIMIT 1;

        IF new_org_id IS NULL THEN
            INSERT INTO public.organizations (name, created_by)
            VALUES (
                COALESCE(user_email, orphan_record.user_id::text) || '''s Organization',
                orphan_record.user_id
            )
            RETURNING id INTO new_org_id;

            INSERT INTO public.organization_members (org_id, user_id, role)
            VALUES (new_org_id, orphan_record.user_id, 'producer-admin');
        END IF;

        UPDATE public.shows
        SET org_id = new_org_id
        WHERE user_id = orphan_record.user_id AND org_id IS NULL;
    END LOOP;
END $$;

-- =====================================================
-- STEP 3: Make org_id NOT NULL
-- =====================================================

ALTER TABLE public.shows ALTER COLUMN org_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_shows_org_id ON public.shows(org_id);

-- =====================================================
-- STEP 4: Rename user_id → created_by
-- =====================================================

ALTER TABLE public.shows RENAME COLUMN user_id TO created_by;
ALTER TABLE public.show_instances RENAME COLUMN user_id TO created_by;

-- =====================================================
-- STEP 5: Add position column to show_instance_performers if missing
-- =====================================================

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public'
        AND table_name = 'show_instance_performers'
        AND column_name = 'position'
    ) THEN
        ALTER TABLE public.show_instance_performers ADD COLUMN position INTEGER DEFAULT 0;
    END IF;
END $$;

-- =====================================================
-- STEP 6: Remove 'producer' from user_roles + clean up
-- =====================================================

-- Delete existing producer role rows first (they are now in organization_members)
DELETE FROM public.user_roles WHERE role = 'producer';

-- Remove the old CHECK constraints and add updated ones
ALTER TABLE public.user_roles DROP CONSTRAINT IF EXISTS user_roles_role_check;
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_role_check
    CHECK (role IN ('admin', 'moderator', 'performer'));

-- Update the self-assignment constraint: was 'producer', now 'performer'
ALTER TABLE public.user_roles DROP CONSTRAINT IF EXISTS user_roles_check;
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_check
    CHECK (assigned_by != user_id OR role = 'performer');

-- Update the audit log constraint too
ALTER TABLE public.role_audit_log DROP CONSTRAINT IF EXISTS role_audit_log_new_role_check;
ALTER TABLE public.role_audit_log ADD CONSTRAINT role_audit_log_new_role_check
    CHECK (new_role IN ('admin', 'moderator', 'performer')) NOT VALID;

-- Update the default role trigger to assign performer instead of producer
CREATE OR REPLACE FUNCTION public.assign_default_role()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.user_roles (user_id, role, assigned_by, notes)
    VALUES (NEW.id, 'performer', NEW.id, 'Default role assigned at registration');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- STEP 7: Update RLS policies on shows and show_instances
-- =====================================================

-- Drop old user_id-based policies on shows
DROP POLICY IF EXISTS "Users can view their own shows" ON public.shows;
DROP POLICY IF EXISTS "Users can insert their own shows" ON public.shows;
DROP POLICY IF EXISTS "Users can update their own shows" ON public.shows;
DROP POLICY IF EXISTS "Users can delete their own shows" ON public.shows;

-- Drop old admin policies on shows (from 08_admin_show_permissions)
DROP POLICY IF EXISTS "Admins can create shows" ON public.shows;
DROP POLICY IF EXISTS "Admins can view all shows" ON public.shows;
DROP POLICY IF EXISTS "Admins can update all shows" ON public.shows;
DROP POLICY IF EXISTS "Admins can delete all shows" ON public.shows;

-- New org-based policies for shows
CREATE POLICY "Org members can view shows" ON public.shows
    FOR SELECT USING (
        org_id = ANY(public.get_user_org_ids())
    );

CREATE POLICY "Org members can insert shows" ON public.shows
    FOR INSERT WITH CHECK (
        org_id = ANY(public.get_user_org_ids()) AND created_by = auth.uid()
    );

CREATE POLICY "Org members can update shows" ON public.shows
    FOR UPDATE USING (
        org_id = ANY(public.get_user_org_ids())
    );

CREATE POLICY "Org members can delete shows" ON public.shows
    FOR DELETE USING (
        org_id = ANY(public.get_user_org_ids())
    );

-- Admin can view all shows
CREATE POLICY "Admins can view all shows" ON public.shows
    FOR SELECT USING (
        public.get_user_role(auth.uid()) = 'admin'
    );

-- Drop old user_id-based policies on show_instances
DROP POLICY IF EXISTS "Users can view their own show instances" ON public.show_instances;
DROP POLICY IF EXISTS "Users can insert their own show instances" ON public.show_instances;
DROP POLICY IF EXISTS "Users can update their own show instances" ON public.show_instances;
DROP POLICY IF EXISTS "Users can delete their own show instances" ON public.show_instances;

-- Drop old admin policies on show_instances (from 08_admin_show_permissions)
DROP POLICY IF EXISTS "Admins can create show instances" ON public.show_instances;
DROP POLICY IF EXISTS "Admins can view all show instances" ON public.show_instances;
DROP POLICY IF EXISTS "Admins can update all show instances" ON public.show_instances;
DROP POLICY IF EXISTS "Admins can delete all show instances" ON public.show_instances;

-- New org-based policies for show_instances
CREATE POLICY "Org members can view show instances" ON public.show_instances
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.shows s
            WHERE s.id = show_instances.show_id
            AND s.org_id = ANY(public.get_user_org_ids())
        )
    );

CREATE POLICY "Org members can insert show instances" ON public.show_instances
    FOR INSERT WITH CHECK (
        created_by = auth.uid() AND
        EXISTS (
            SELECT 1 FROM public.shows s
            WHERE s.id = show_instances.show_id
            AND s.org_id = ANY(public.get_user_org_ids())
        )
    );

CREATE POLICY "Org members can update show instances" ON public.show_instances
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.shows s
            WHERE s.id = show_instances.show_id
            AND s.org_id = ANY(public.get_user_org_ids())
        )
    );

CREATE POLICY "Org members can delete show instances" ON public.show_instances
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM public.shows s
            WHERE s.id = show_instances.show_id
            AND s.org_id = ANY(public.get_user_org_ids())
        )
    );

-- Update show_instance_performers policies to be org-based
DROP POLICY IF EXISTS "Users view performers for own show instances" ON public.show_instance_performers;
DROP POLICY IF EXISTS "Users manage performers for own show instances" ON public.show_instance_performers;

CREATE POLICY "Org members view performers" ON public.show_instance_performers
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.show_instances si
            JOIN public.shows s ON s.id = si.show_id
            WHERE si.id = show_instance_performers.show_instance_id
            AND s.org_id = ANY(public.get_user_org_ids())
        )
    );

CREATE POLICY "Org members manage performers" ON public.show_instance_performers
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.show_instances si
            JOIN public.shows s ON s.id = si.show_id
            WHERE si.id = show_instance_performers.show_instance_id
            AND s.org_id = ANY(public.get_user_org_ids())
        )
    );

-- Update the producer insert policy on performer_profiles
DROP POLICY IF EXISTS "Producers can create performer profiles" ON public.performer_profiles;
CREATE POLICY "Org members can create performer profiles" ON public.performer_profiles
    FOR INSERT WITH CHECK (
        auth.uid() IS NOT NULL AND
        ARRAY_LENGTH(public.get_user_org_ids(), 1) > 0
    );

-- =====================================================
-- STEP 8: Contact log policies (deferred from 14 because they need shows.org_id)
-- =====================================================

-- Org members can view contact logs for show instances they have access to
CREATE POLICY "Org members can view contact logs" ON public.performer_contact_log
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.show_instances si
            JOIN public.shows s ON s.id = si.show_id
            WHERE si.id = performer_contact_log.show_instance_id
            AND s.org_id = ANY(public.get_user_org_ids())
        )
    );

-- Org members can insert contact logs for their org's show instances
CREATE POLICY "Org members can insert contact logs" ON public.performer_contact_log
    FOR INSERT WITH CHECK (
        contacted_by = auth.uid() AND
        EXISTS (
            SELECT 1 FROM public.show_instances si
            JOIN public.shows s ON s.id = si.show_id
            WHERE si.id = performer_contact_log.show_instance_id
            AND s.org_id = ANY(public.get_user_org_ids())
        )
    );
