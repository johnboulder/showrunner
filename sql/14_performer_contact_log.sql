-- =====================================================
-- PERFORMER CONTACT LOG
-- =====================================================
-- Feature: 006-org-producer-roles
-- Created: 2026-03-20
-- Dependencies: 09_show_instance_performers.sql, 04_performer_profiles.sql
--
-- Append-only log of contact attempts for performers on show instances.

CREATE TABLE IF NOT EXISTS public.performer_contact_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    show_instance_id UUID NOT NULL REFERENCES public.show_instances(id) ON DELETE CASCADE,
    performer_id UUID NOT NULL REFERENCES public.performer_profiles(id) ON DELETE CASCADE,
    contacted_by UUID NOT NULL REFERENCES auth.users(id),
    contact_type TEXT NOT NULL CHECK (contact_type IN ('email', 'sms', 'phone')),
    message_type TEXT NOT NULL CHECK (message_type IN ('confirmation_request', 'general', 'reminder')),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for "latest contact per performer per instance" queries
CREATE INDEX IF NOT EXISTS idx_contact_log_instance_performer
    ON public.performer_contact_log(show_instance_id, performer_id, created_at DESC);

-- Index for performer contact history
CREATE INDEX IF NOT EXISTS idx_contact_log_performer
    ON public.performer_contact_log(performer_id, created_at DESC);

-- =====================================================
-- ROW LEVEL SECURITY
-- =====================================================

ALTER TABLE public.performer_contact_log ENABLE ROW LEVEL SECURITY;

-- Admins can view all contact logs
CREATE POLICY "Admins can view all contact logs" ON public.performer_contact_log
    FOR SELECT USING (
        public.get_user_role(auth.uid()) = 'admin'
    );

-- NOTE: Org-member policies for performer_contact_log are in
-- 15_migrate_producers_to_orgs.sql because they reference shows.org_id
-- which is added in that migration.

-- =====================================================
-- GRANTS
-- =====================================================

GRANT ALL ON public.performer_contact_log TO authenticated;
