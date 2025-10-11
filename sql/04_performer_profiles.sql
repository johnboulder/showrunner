-- =====================================================
-- PERFORMER PROFILES EXTENSION FOR SHOWRUNNER APP
-- =====================================================
-- This adds performer profile management to the existing schema
-- Created: 2025-10-10
-- Dependencies: 00_complete_setup.sql and 03_role_system.sql must be run first
--
-- This script adds performer profile functionality while integrating
-- with the existing role system and maintaining all current functionality

-- =====================================================
-- PERFORMER PROFILE MANAGEMENT SYSTEM
-- =====================================================

-- Extended performer profile information
CREATE TABLE IF NOT EXISTS public.performer_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    stage_name VARCHAR(100),
    bio TEXT,
    specialties TEXT[] DEFAULT '{}', -- Array of performance specialties
    experience_level VARCHAR(20) DEFAULT 'beginner' 
        CHECK (experience_level IN ('beginner', 'intermediate', 'professional', 'expert')),
    hourly_rate DECIMAL(10,2),
    currency VARCHAR(3) DEFAULT 'USD',
    availability_status VARCHAR(20) DEFAULT 'available' 
        CHECK (availability_status IN ('available', 'busy', 'unavailable')),
    profile_image_url TEXT,
    contact_phone VARCHAR(20),
    contact_email VARCHAR(255),
    location_city VARCHAR(100),
    location_state VARCHAR(100),
    location_country VARCHAR(100) DEFAULT 'USA',
    social_links JSONB DEFAULT '{}', -- {instagram: "@handle", twitter: "@handle", etc}
    
    -- Performance metrics
    total_bookings INTEGER DEFAULT 0,
    successful_bookings INTEGER DEFAULT 0,
    cancelled_bookings INTEGER DEFAULT 0,
    no_show_count INTEGER DEFAULT 0,
    last_booking_date TIMESTAMP WITH TIME ZONE,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    UNIQUE(user_id), -- One profile per user
    CHECK (hourly_rate >= 0),
    CHECK (total_bookings >= 0),
    CHECK (successful_bookings >= 0),
    CHECK (cancelled_bookings >= 0),
    CHECK (no_show_count >= 0),
    CHECK (successful_bookings + cancelled_bookings <= total_bookings)
);

-- Performer ratings and reviews system
CREATE TABLE IF NOT EXISTS public.performer_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    performer_id UUID NOT NULL REFERENCES public.performer_profiles(id) ON DELETE CASCADE,
    reviewer_id UUID NOT NULL REFERENCES auth.users(id),
    show_id UUID REFERENCES public.shows(id) ON DELETE SET NULL,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    review_text TEXT,
    is_featured BOOLEAN DEFAULT false, -- For highlighting exceptional reviews
    is_verified BOOLEAN DEFAULT false, -- For confirmed collaborations
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    UNIQUE(performer_id, reviewer_id, show_id) -- One review per reviewer per show
);

-- Performer availability tracking
CREATE TABLE IF NOT EXISTS public.performer_availability (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    performer_id UUID NOT NULL REFERENCES public.performer_profiles(id) ON DELETE CASCADE,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    availability_type VARCHAR(20) DEFAULT 'available' 
        CHECK (availability_type IN ('available', 'busy', 'maybe', 'blocked')),
    notes TEXT,
    recurring_pattern JSONB, -- For recurring availability patterns
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    CHECK (end_time > start_time)
);

-- =====================================================
-- ROW LEVEL SECURITY POLICIES
-- =====================================================

-- Enable RLS on all performer-related tables
ALTER TABLE public.performer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.performer_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.performer_availability ENABLE ROW LEVEL SECURITY;

-- Performer Profiles Policies
-- Users can manage their own performer profile
CREATE POLICY "Users manage own performer profile" ON public.performer_profiles
    FOR ALL USING (user_id = auth.uid());

-- Authenticated users can view performer profiles (with role-based filtering in application)
CREATE POLICY "Authenticated users view performer profiles" ON public.performer_profiles
    FOR SELECT USING (
        auth.role() = 'authenticated'
    );

-- Performer Reviews Policies
-- Anyone can view reviews (public information)
CREATE POLICY "Anyone can view performer reviews" ON public.performer_reviews
    FOR SELECT USING (true);

-- Users can create reviews for performers they've worked with
-- (Application layer will enforce show collaboration requirement)
CREATE POLICY "Users can create reviews" ON public.performer_reviews
    FOR INSERT WITH CHECK (reviewer_id = auth.uid());

-- Reviewers can update their own reviews
CREATE POLICY "Reviewers can update own reviews" ON public.performer_reviews
    FOR UPDATE USING (reviewer_id = auth.uid());

-- Reviewers can delete their own reviews
CREATE POLICY "Reviewers can delete own reviews" ON public.performer_reviews
    FOR DELETE USING (reviewer_id = auth.uid());

-- Performer Availability Policies
-- Performers can manage their own availability
CREATE POLICY "Performers manage own availability" ON public.performer_availability
    FOR ALL USING (
        performer_id IN (
            SELECT id FROM public.performer_profiles WHERE user_id = auth.uid()
        )
    );

-- Producers and moderators can view performer availability for scheduling
CREATE POLICY "Authorized users view availability" ON public.performer_availability
    FOR SELECT USING (
        public.user_has_role_or_higher('producer', auth.uid())
    );

-- =====================================================
-- AUTOMATIC PROFILE UPDATES AND TRIGGERS
-- =====================================================

-- Function to update performer profile updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_performer_profile_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for performer profile updates
DROP TRIGGER IF EXISTS update_performer_profile_timestamp_trigger ON public.performer_profiles;
CREATE TRIGGER update_performer_profile_timestamp_trigger
    BEFORE UPDATE ON public.performer_profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.update_performer_profile_timestamp();

-- Function to update review timestamp
CREATE OR REPLACE FUNCTION public.update_review_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for review updates
DROP TRIGGER IF EXISTS update_review_timestamp_trigger ON public.performer_reviews;
CREATE TRIGGER update_review_timestamp_trigger
    BEFORE UPDATE ON public.performer_reviews
    FOR EACH ROW
    EXECUTE FUNCTION public.update_review_timestamp();

-- =====================================================
-- HELPER FUNCTIONS FOR PERFORMER METRICS
-- =====================================================

-- Function to calculate performer's average rating
CREATE OR REPLACE FUNCTION public.get_performer_average_rating(performer_profile_id UUID)
RETURNS DECIMAL(3,2) AS $$
DECLARE
    avg_rating DECIMAL(3,2);
BEGIN
    SELECT ROUND(AVG(rating), 2) INTO avg_rating
    FROM public.performer_reviews
    WHERE performer_id = performer_profile_id;
    
    RETURN COALESCE(avg_rating, 0.00);
END;
$$ LANGUAGE plpgsql;

-- Function to get performer's total review count
CREATE OR REPLACE FUNCTION public.get_performer_review_count(performer_profile_id UUID)
RETURNS INTEGER AS $$
DECLARE
    review_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO review_count
    FROM public.performer_reviews
    WHERE performer_id = performer_profile_id;
    
    RETURN review_count;
END;
$$ LANGUAGE plpgsql;

-- Function to update performer booking metrics
CREATE OR REPLACE FUNCTION public.update_performer_booking_metrics(
    performer_user_id UUID,
    booking_status VARCHAR(20) -- 'successful', 'cancelled', 'no_show'
)
RETURNS VOID AS $$
BEGIN
    UPDATE public.performer_profiles
    SET 
        total_bookings = total_bookings + 1,
        successful_bookings = CASE 
            WHEN booking_status = 'successful' THEN successful_bookings + 1 
            ELSE successful_bookings 
        END,
        cancelled_bookings = CASE 
            WHEN booking_status = 'cancelled' THEN cancelled_bookings + 1 
            ELSE cancelled_bookings 
        END,
        no_show_count = CASE 
            WHEN booking_status = 'no_show' THEN no_show_count + 1 
            ELSE no_show_count 
        END,
        last_booking_date = NOW(),
        updated_at = NOW()
    WHERE user_id = performer_user_id;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- PERFORMANCE INDEXES
-- =====================================================

-- Performer profiles indexes
CREATE INDEX IF NOT EXISTS idx_performer_profiles_user_id 
ON public.performer_profiles(user_id);

CREATE INDEX IF NOT EXISTS idx_performer_profiles_location 
ON public.performer_profiles(location_city, location_state);

CREATE INDEX IF NOT EXISTS idx_performer_profiles_specialties 
ON public.performer_profiles USING gin(specialties);

CREATE INDEX IF NOT EXISTS idx_performer_profiles_experience 
ON public.performer_profiles(experience_level);

CREATE INDEX IF NOT EXISTS idx_performer_profiles_availability_status 
ON public.performer_profiles(availability_status);

-- Reviews indexes
CREATE INDEX IF NOT EXISTS idx_performer_reviews_performer_id 
ON public.performer_reviews(performer_id);

CREATE INDEX IF NOT EXISTS idx_performer_reviews_reviewer_id 
ON public.performer_reviews(reviewer_id);

CREATE INDEX IF NOT EXISTS idx_performer_reviews_show_id 
ON public.performer_reviews(show_id);

CREATE INDEX IF NOT EXISTS idx_performer_reviews_rating 
ON public.performer_reviews(rating);

CREATE INDEX IF NOT EXISTS idx_performer_reviews_created_at 
ON public.performer_reviews(created_at DESC);

-- Availability indexes
CREATE INDEX IF NOT EXISTS idx_performer_availability_performer_id 
ON public.performer_availability(performer_id);

CREATE INDEX IF NOT EXISTS idx_performer_availability_time_range 
ON public.performer_availability(start_time, end_time);

CREATE INDEX IF NOT EXISTS idx_performer_availability_type 
ON public.performer_availability(availability_type);

-- =====================================================
-- PERMISSIONS
-- =====================================================

-- Grant permissions following existing pattern
GRANT ALL ON public.performer_profiles TO authenticated;
GRANT ALL ON public.performer_reviews TO authenticated;
GRANT ALL ON public.performer_availability TO authenticated;

-- Grant usage on sequences
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- =====================================================
-- SAMPLE DATA FOR DEVELOPMENT (Optional)
-- =====================================================

-- Uncomment the following section for development/testing environments
-- DO $$
-- DECLARE
--     sample_user_id UUID;
-- BEGIN
--     -- Get a sample user ID (first user in the system)
--     SELECT id INTO sample_user_id FROM auth.users LIMIT 1;
--     
--     IF sample_user_id IS NOT NULL THEN
--         -- Create a sample performer profile
--         INSERT INTO public.performer_profiles (
--             user_id, stage_name, bio, specialties, experience_level,
--             hourly_rate, location_city, location_state
--         ) VALUES (
--             sample_user_id, 
--             'Sample Performer', 
--             'A versatile entertainer with years of experience',
--             ARRAY['comedy', 'music', 'magic'],
--             'professional',
--             150.00,
--             'Los Angeles',
--             'CA'
--         ) ON CONFLICT (user_id) DO NOTHING;
--     END IF;
-- END $$;

-- =====================================================
-- VERIFICATION QUERIES
-- =====================================================

-- Verify performer tables were created
SELECT table_name, table_schema 
FROM information_schema.tables 
WHERE table_name IN ('performer_profiles', 'performer_reviews', 'performer_availability')
AND table_schema = 'public';

-- Verify RLS is enabled
SELECT schemaname, tablename, rowsecurity 
FROM pg_tables 
WHERE tablename IN ('performer_profiles', 'performer_reviews', 'performer_availability');

-- Test helper functions
SELECT public.get_performer_average_rating(gen_random_uuid()) as sample_rating_function;

-- =====================================================
-- COMPLETION MESSAGE
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '✅ Performer profiles extension completed successfully!';
    RAISE NOTICE '👤 Tables: performer_profiles, performer_reviews, performer_availability created';
    RAISE NOTICE '🔒 RLS policies active for role-based access';
    RAISE NOTICE '📊 Performance metrics and rating system ready';
    RAISE NOTICE '🔍 Search indexes created for optimal performance';
    RAISE NOTICE '⚡ Helper functions for ratings and metrics available';
    RAISE NOTICE '';
    RAISE NOTICE 'Next step: Run 05_calendar_permissions.sql';
END $$;