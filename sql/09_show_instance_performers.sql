-- =====================================================
-- SHOW INSTANCE PERFORMERS ASSOCIATION
-- =====================================================
-- This adds the ability to associate performers with specific show instances
-- Created: 2025-12-26
-- Dependencies: 00_complete_setup.sql, 03_role_system.sql, 04_performer_profiles.sql
--
-- This creates a junction table to link performers to show instances

-- =====================================================
-- SHOW INSTANCE PERFORMERS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.show_instance_performers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    show_instance_id UUID NOT NULL REFERENCES public.show_instances(id) ON DELETE CASCADE,
    performer_id UUID NOT NULL REFERENCES public.performer_profiles(id) ON DELETE CASCADE,
    performance_role TEXT,
    booking_status TEXT DEFAULT 'pending',
    payment_amount DECIMAL(10,2),
    payment_currency TEXT DEFAULT 'USD',
    payment_status TEXT DEFAULT 'unpaid',
    set_duration_minutes INTEGER,
    notes TEXT,
    invited_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    confirmed_at TIMESTAMP WITH TIME ZONE,
    cancelled_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(show_instance_id, performer_id)
);

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_show_instance_performers_instance
    ON public.show_instance_performers(show_instance_id);

CREATE INDEX IF NOT EXISTS idx_show_instance_performers_performer
    ON public.show_instance_performers(performer_id);

CREATE INDEX IF NOT EXISTS idx_show_instance_performers_created
    ON public.show_instance_performers(created_at DESC);

-- =====================================================
-- ROW LEVEL SECURITY POLICIES
-- =====================================================

ALTER TABLE public.show_instance_performers ENABLE ROW LEVEL SECURITY;

-- Users can view performers for their own show instances
CREATE POLICY "Users view performers for own show instances" ON public.show_instance_performers
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.show_instances si
            WHERE si.id = show_instance_performers.show_instance_id
            AND si.user_id = auth.uid()
        )
    );

-- Users can manage performers for their own show instances
CREATE POLICY "Users manage performers for own show instances" ON public.show_instance_performers
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.show_instances si
            WHERE si.id = show_instance_performers.show_instance_id
            AND si.user_id = auth.uid()
        )
    );

-- Performers can view their own bookings
CREATE POLICY "Performers view own bookings" ON public.show_instance_performers
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.performer_profiles pp
            WHERE pp.id = show_instance_performers.performer_id
            AND pp.user_id = auth.uid()
        )
    );

-- Admins can view and manage all performer bookings
CREATE POLICY "Admins manage all performer bookings" ON public.show_instance_performers
    FOR ALL USING (
        public.user_has_role_or_higher('admin')
    );


-- =====================================================
-- TRIGGERS
-- =====================================================

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_show_instance_performer_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_show_instance_performer_timestamp_trigger
    ON public.show_instance_performers;

CREATE TRIGGER update_show_instance_performer_timestamp_trigger
    BEFORE UPDATE ON public.show_instance_performers
    FOR EACH ROW
    EXECUTE FUNCTION public.update_show_instance_performer_timestamp();

-- =====================================================
-- GRANTS
-- =====================================================

GRANT ALL ON public.show_instance_performers TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- =====================================================
-- VERIFICATION
-- =====================================================

-- Verify table was created
SELECT table_name, table_schema
FROM information_schema.tables
WHERE table_name = 'show_instance_performers'
AND table_schema = 'public';

-- Verify RLS is enabled
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE tablename = 'show_instance_performers';

-- List all policies
SELECT schemaname, tablename, policyname, cmd
FROM pg_policies
WHERE schemaname = 'public'
AND tablename = 'show_instance_performers'
ORDER BY cmd;

-- =====================================================
-- COMPLETION MESSAGE
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '✅ Show instance performers association completed successfully!';
    RAISE NOTICE '📊 Table: show_instance_performers created';
    RAISE NOTICE '🔒 RLS policies active for access control';
    RAISE NOTICE '⚡ Indexes created for optimal performance';
    RAISE NOTICE '🔄 Triggers: auto timestamp updates';
    RAISE NOTICE '';
    RAISE NOTICE 'Performers can now be associated with show instances!';
END
$$;

