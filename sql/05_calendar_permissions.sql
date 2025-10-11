-- ====================================================
-- CALENDAR & PERMISSIONS EXTENSION FOR SHOWRUNNER APP
-- ====================================================
-- This adds calendar and scheduling functionality to existing schema
-- Created: 2025-10-10
-- Dependencies: 00_complete_setup.sql, 03_role_system.sql, 04_performer_profiles.sql
--
-- This script adds calendar management while integrating with existing
-- shows system and the new role-based access control

-- ====================================================
-- CALENDAR EVENTS AND SCHEDULING SYSTEM
-- ====================================================

-- Calendar events with role-based permissions
CREATE TABLE IF NOT EXISTS public.calendar_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    show_id UUID REFERENCES public.shows(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    event_type VARCHAR(50) DEFAULT 'rehearsal' 
        CHECK (event_type IN ('rehearsal', 'performance', 'meeting', 'audition', 'other')),
    location VARCHAR(255),
    created_by UUID NOT NULL REFERENCES auth.users(id),
    is_public BOOLEAN DEFAULT false,
    attendee_ids UUID[] DEFAULT '{}', -- Array of user IDs
    notes TEXT,
    
    -- Recurring event support
    recurring_pattern JSONB, -- {frequency: 'weekly', interval: 1, days: ['monday', 'wednesday']}
    recurring_series_id UUID, -- Links recurring events together
    is_recurring_exception BOOLEAN DEFAULT false, -- Modified instance of recurring series
    
    -- Status and metadata
    status VARCHAR(20) DEFAULT 'scheduled' 
        CHECK (status IN ('scheduled', 'confirmed', 'cancelled', 'completed')),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    CHECK (end_time > start_time),
    CHECK (array_length(attendee_ids, 1) <= 50) -- Reasonable limit
);

-- Extend existing show_instances to integrate with calendar
-- Add calendar event reference to existing show_instances
ALTER TABLE public.show_instances 
ADD COLUMN IF NOT EXISTS calendar_event_id UUID REFERENCES public.calendar_events(id) ON DELETE SET NULL;

-- Contact management and import system
CREATE TABLE IF NOT EXISTS public.contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(20),
    company VARCHAR(255),
    role VARCHAR(100), -- Industry role (agent, director, etc)
    tags TEXT[] DEFAULT '{}',
    notes TEXT,
    
    -- Import tracking
    contact_source VARCHAR(50) DEFAULT 'manual' 
        CHECK (contact_source IN ('manual', 'import', 'sync', 'referral')),
    import_batch_id UUID,
    
    -- Social and professional links
    social_links JSONB DEFAULT '{}',
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Prevent duplicate contacts per user
    UNIQUE(user_id, email)
);

-- Contact import job tracking
CREATE TABLE IF NOT EXISTS public.contact_import_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    filename VARCHAR(255) NOT NULL,
    file_size INTEGER,
    import_format VARCHAR(20) CHECK (import_format IN ('csv', 'vcard', 'json')),
    status VARCHAR(20) DEFAULT 'processing' 
        CHECK (status IN ('processing', 'completed', 'failed', 'cancelled')),
    
    -- Import statistics
    total_contacts INTEGER DEFAULT 0,
    imported_contacts INTEGER DEFAULT 0,
    failed_contacts INTEGER DEFAULT 0,
    duplicate_contacts INTEGER DEFAULT 0,
    skipped_contacts INTEGER DEFAULT 0,
    
    -- Error handling
    error_details JSONB DEFAULT '{}',
    
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    
    -- Progress tracking
    progress_percentage INTEGER DEFAULT 0 CHECK (progress_percentage >= 0 AND progress_percentage <= 100)
);

-- Booking notifications queue
CREATE TABLE IF NOT EXISTS public.booking_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id UUID NOT NULL REFERENCES auth.users(id),
    sender_id UUID REFERENCES auth.users(id),
    show_id UUID REFERENCES public.shows(id),
    calendar_event_id UUID REFERENCES public.calendar_events(id),
    
    -- Notification content
    notification_type VARCHAR(50) NOT NULL 
        CHECK (notification_type IN ('booking_request', 'booking_confirmation', 'booking_cancellation', 
                                    'schedule_change', 'reminder', 'general')),
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    action_url TEXT, -- Deep link to relevant page
    
    -- Delivery tracking
    is_read BOOLEAN DEFAULT false,
    is_sent BOOLEAN DEFAULT false,
    delivery_method VARCHAR(20) DEFAULT 'email' CHECK (delivery_method IN ('email', 'sms', 'push', 'in_app')),
    sent_at TIMESTAMP WITH TIME ZONE,
    read_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE,
    
    -- Additional context
    metadata JSONB DEFAULT '{}',
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Notification preferences per user
CREATE TABLE IF NOT EXISTS public.notification_preferences (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    
    -- Delivery preferences
    email_notifications BOOLEAN DEFAULT true,
    sms_notifications BOOLEAN DEFAULT false,
    push_notifications BOOLEAN DEFAULT true,
    
    -- Notification type preferences
    notification_types JSONB DEFAULT '{
        "booking_request": true, 
        "booking_confirmation": true, 
        "booking_cancellation": true, 
        "schedule_change": true,
        "reminder": true
    }',
    
    -- Timing preferences
    quiet_hours_start TIME DEFAULT '22:00',
    quiet_hours_end TIME DEFAULT '08:00',
    timezone VARCHAR(50) DEFAULT 'UTC',
    
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ====================================================
-- ROW LEVEL SECURITY POLICIES
-- ====================================================

-- Enable RLS on all calendar and contact tables
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_import_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

-- Calendar Events Policies
-- Users can view events they created, are attending, or are part of associated shows
CREATE POLICY "View accessible calendar events" ON public.calendar_events
    FOR SELECT USING (
        created_by = auth.uid() OR
        auth.uid() = ANY(attendee_ids) OR
        is_public = true OR
        show_id IN (SELECT id FROM public.shows WHERE user_id = auth.uid()) OR
        public.user_has_role_or_higher('moderator', auth.uid())
    );

-- Users can create events for their shows or general events
CREATE POLICY "Create calendar events" ON public.calendar_events
    FOR INSERT WITH CHECK (
        created_by = auth.uid() AND (
            show_id IS NULL OR
            show_id IN (SELECT id FROM public.shows WHERE user_id = auth.uid()) OR
            public.user_has_role_or_higher('moderator', auth.uid())
        )
    );

-- Users can update events they created or have moderator+ role
CREATE POLICY "Update calendar events" ON public.calendar_events
    FOR UPDATE USING (
        created_by = auth.uid() OR
        public.user_has_role_or_higher('moderator', auth.uid())
    );

-- Users can delete events they created or have admin role
CREATE POLICY "Delete calendar events" ON public.calendar_events
    FOR DELETE USING (
        created_by = auth.uid() OR
        public.user_has_role_or_higher('admin', auth.uid())
    );

-- Contacts Policies (users manage their own contacts)
CREATE POLICY "Users manage own contacts" ON public.contacts
    FOR ALL USING (user_id = auth.uid());

-- Contact Import Jobs Policies
CREATE POLICY "Users manage own import jobs" ON public.contact_import_jobs
    FOR ALL USING (user_id = auth.uid());

-- Booking Notifications Policies
CREATE POLICY "Users manage own notifications" ON public.booking_notifications
    FOR ALL USING (recipient_id = auth.uid() OR sender_id = auth.uid());

-- Notification Preferences Policies
CREATE POLICY "Users manage own notification preferences" ON public.notification_preferences
    FOR ALL USING (user_id = auth.uid());

-- ====================================================
-- AUTOMATIC UPDATES AND TRIGGERS
-- ====================================================

-- Update timestamp functions
CREATE OR REPLACE FUNCTION public.update_calendar_event_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.update_contact_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.update_notification_preferences_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for timestamp updates
DROP TRIGGER IF EXISTS update_calendar_event_timestamp_trigger ON public.calendar_events;
CREATE TRIGGER update_calendar_event_timestamp_trigger
    BEFORE UPDATE ON public.calendar_events
    FOR EACH ROW
    EXECUTE FUNCTION public.update_calendar_event_timestamp();

DROP TRIGGER IF EXISTS update_contact_timestamp_trigger ON public.contacts;
CREATE TRIGGER update_contact_timestamp_trigger
    BEFORE UPDATE ON public.contacts
    FOR EACH ROW
    EXECUTE FUNCTION public.update_contact_timestamp();

DROP TRIGGER IF EXISTS update_notification_preferences_timestamp_trigger ON public.notification_preferences;
CREATE TRIGGER update_notification_preferences_timestamp_trigger
    BEFORE UPDATE ON public.notification_preferences
    FOR EACH ROW
    EXECUTE FUNCTION public.update_notification_preferences_timestamp();

-- ====================================================
-- HELPER FUNCTIONS
-- ====================================================

-- Function to check for calendar conflicts
CREATE OR REPLACE FUNCTION public.check_calendar_conflicts(
    user_uuid UUID,
    event_start TIMESTAMP WITH TIME ZONE,
    event_end TIMESTAMP WITH TIME ZONE,
    exclude_event_id UUID DEFAULT NULL
)
RETURNS TABLE(conflicting_event_id UUID, conflicting_title VARCHAR, conflict_start TIMESTAMP WITH TIME ZONE, conflict_end TIMESTAMP WITH TIME ZONE) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ce.id,
        ce.title,
        ce.start_time,
        ce.end_time
    FROM public.calendar_events ce
    WHERE 
        user_uuid = ANY(ce.attendee_ids) AND
        ce.id != COALESCE(exclude_event_id, '00000000-0000-0000-0000-000000000000'::UUID) AND
        (
            (event_start >= ce.start_time AND event_start < ce.end_time) OR
            (event_end > ce.start_time AND event_end <= ce.end_time) OR
            (event_start <= ce.start_time AND event_end >= ce.end_time)
        );
END;
$$ LANGUAGE plpgsql;

-- Function to create notification preferences for new users
CREATE OR REPLACE FUNCTION public.create_default_notification_preferences()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.notification_preferences (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for default notification preferences
DROP TRIGGER IF EXISTS create_notification_preferences_trigger ON auth.users;
CREATE TRIGGER create_notification_preferences_trigger
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.create_default_notification_preferences();

-- ====================================================
-- PERFORMANCE INDEXES
-- ====================================================

-- Calendar events indexes
CREATE INDEX IF NOT EXISTS idx_calendar_events_show_id ON public.calendar_events(show_id);
CREATE INDEX IF NOT EXISTS idx_calendar_events_created_by ON public.calendar_events(created_by);
CREATE INDEX IF NOT EXISTS idx_calendar_events_time_range ON public.calendar_events(start_time, end_time);
CREATE INDEX IF NOT EXISTS idx_calendar_events_attendees ON public.calendar_events USING gin(attendee_ids);
CREATE INDEX IF NOT EXISTS idx_calendar_events_type ON public.calendar_events(event_type);
CREATE INDEX IF NOT EXISTS idx_calendar_events_recurring ON public.calendar_events(recurring_series_id) WHERE recurring_series_id IS NOT NULL;

-- Contacts indexes
CREATE INDEX IF NOT EXISTS idx_contacts_user_id ON public.contacts(user_id);
CREATE INDEX IF NOT EXISTS idx_contacts_email ON public.contacts(email);
CREATE INDEX IF NOT EXISTS idx_contacts_name ON public.contacts(name);
CREATE INDEX IF NOT EXISTS idx_contacts_tags ON public.contacts USING gin(tags);
CREATE INDEX IF NOT EXISTS idx_contacts_source ON public.contacts(contact_source);
CREATE INDEX IF NOT EXISTS idx_contacts_search ON public.contacts USING gin(to_tsvector('english', name || ' ' || COALESCE(email, '') || ' ' || COALESCE(company, '')));

-- Contact import jobs indexes
CREATE INDEX IF NOT EXISTS idx_contact_imports_user_id ON public.contact_import_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_contact_imports_status ON public.contact_import_jobs(status);
CREATE INDEX IF NOT EXISTS idx_contact_imports_started_at ON public.contact_import_jobs(started_at DESC);

-- Notifications indexes
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON public.booking_notifications(recipient_id, is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_sender ON public.booking_notifications(sender_id);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON public.booking_notifications(notification_type);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.booking_notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_expires ON public.booking_notifications(expires_at) WHERE expires_at IS NOT NULL;

-- ====================================================
-- PERMISSIONS
-- ====================================================

-- Grant permissions following existing patterns
GRANT ALL ON public.calendar_events TO authenticated;
GRANT ALL ON public.contacts TO authenticated;
GRANT ALL ON public.contact_import_jobs TO authenticated;
GRANT ALL ON public.booking_notifications TO authenticated;
GRANT ALL ON public.notification_preferences TO authenticated;

-- Grant usage on sequences
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- ====================================================
-- VERIFICATION QUERIES
-- ====================================================

-- Verify all calendar tables were created
SELECT table_name, table_schema 
FROM information_schema.tables 
WHERE table_name IN ('calendar_events', 'contacts', 'contact_import_jobs', 'booking_notifications', 'notification_preferences')
AND table_schema = 'public';

-- Verify RLS is enabled
SELECT schemaname, tablename, rowsecurity 
FROM pg_tables 
WHERE tablename IN ('calendar_events', 'contacts', 'contact_import_jobs', 'booking_notifications', 'notification_preferences');

-- Test helper function
SELECT public.check_calendar_conflicts(auth.uid(), NOW(), NOW() + INTERVAL '1 hour') as conflict_test;

-- ====================================================
-- COMPLETION MESSAGE
-- ====================================================

DO $$
BEGIN
    RAISE NOTICE '✅ Calendar & permissions extension completed successfully!';
    RAISE NOTICE '📅 Tables: calendar_events, contacts, contact_import_jobs, booking_notifications created';
    RAISE NOTICE '🔒 RLS policies active with role-based calendar access';
    RAISE NOTICE '🔔 Notification system with user preferences ready';
    RAISE NOTICE '📞 Contact management with import tracking available';
    RAISE NOTICE '🔍 Full-text search indexes for contacts created';
    RAISE NOTICE '⚡ Conflict checking and helper functions available';
    RAISE NOTICE '';
    RAISE NOTICE 'Database foundation complete! Ready for service layer implementation.';
END $$;