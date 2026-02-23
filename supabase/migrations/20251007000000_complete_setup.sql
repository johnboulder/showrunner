-- ===========================================
-- COMPLETE DATABASE SETUP - SHOWRUNNER APP
-- ===========================================
-- This file contains the complete database setup for the Showrunner application
-- Created: 2025-10-07
-- Purpose: Full database initialization from scratch
-- 
-- IMPORTANT: Run this script in a fresh Supabase project or PostgreSQL database
-- This script assumes that the auth schema already exists (standard in Supabase)

-- ===========================================
-- EXTENSIONS AND BASIC SETUP
-- ===========================================

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ===========================================
-- USER CONFIGURATIONS TABLE
-- ===========================================

-- Create user_configurations table
CREATE TABLE IF NOT EXISTS public.user_configurations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    configuration_name VARCHAR(255) NOT NULL,
    configuration_data JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on user_configurations
ALTER TABLE public.user_configurations ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for user_configurations
CREATE POLICY "Users can view their own configurations" ON public.user_configurations
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own configurations" ON public.user_configurations
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own configurations" ON public.user_configurations
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own configurations" ON public.user_configurations
    FOR DELETE USING (auth.uid() = user_id);

-- ===========================================
-- SHOW MANAGEMENT TABLES
-- ===========================================

-- Create shows table
CREATE TABLE IF NOT EXISTS public.shows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create show_instances table
CREATE TABLE IF NOT EXISTS public.show_instances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    show_id UUID NOT NULL REFERENCES public.shows(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    show_date TIMESTAMP WITH TIME ZONE NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on show management tables
ALTER TABLE public.shows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.show_instances ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for shows
CREATE POLICY "Users can view their own shows" ON public.shows
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own shows" ON public.shows
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own shows" ON public.shows
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own shows" ON public.shows
    FOR DELETE USING (auth.uid() = user_id);

-- Create RLS policies for show_instances
CREATE POLICY "Users can view their own show instances" ON public.show_instances
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own show instances" ON public.show_instances
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own show instances" ON public.show_instances
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own show instances" ON public.show_instances
    FOR DELETE USING (auth.uid() = user_id);

-- ===========================================
-- PERMISSIONS
-- ===========================================

-- Grant permissions to authenticated users
GRANT ALL ON public.user_configurations TO authenticated;
GRANT ALL ON public.shows TO authenticated;
GRANT ALL ON public.show_instances TO authenticated;

-- Grant permissions to anonymous users (for signup process)
GRANT ALL ON public.user_configurations TO anon;

-- Grant usage on sequences
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon;

-- ===========================================
-- INDEXES FOR PERFORMANCE
-- ===========================================

-- User configurations indexes
CREATE INDEX IF NOT EXISTS idx_user_configurations_user_id 
ON public.user_configurations(user_id);

CREATE INDEX IF NOT EXISTS idx_user_configurations_created_at 
ON public.user_configurations(created_at DESC);

-- Shows indexes
CREATE INDEX IF NOT EXISTS idx_shows_user_id ON public.shows(user_id);
CREATE INDEX IF NOT EXISTS idx_shows_created_at ON public.shows(created_at DESC);

-- Show instances indexes
CREATE INDEX IF NOT EXISTS idx_show_instances_show_id ON public.show_instances(show_id);
CREATE INDEX IF NOT EXISTS idx_show_instances_user_id ON public.show_instances(user_id);
CREATE INDEX IF NOT EXISTS idx_show_instances_show_date ON public.show_instances(show_date);

-- ===========================================
-- VERIFICATION QUERIES
-- ===========================================

-- Check if all tables were created
SELECT table_name, table_schema 
FROM information_schema.tables 
WHERE table_name IN ('user_configurations', 'shows', 'show_instances')
AND table_schema = 'public';

-- Check if RLS is enabled on all tables
SELECT schemaname, tablename, rowsecurity 
FROM pg_tables 
WHERE tablename IN ('user_configurations', 'shows', 'show_instances');

-- Count total policies created
SELECT COUNT(*) as total_policies
FROM pg_policies 
WHERE tablename IN ('user_configurations', 'shows', 'show_instances');

-- ===========================================
-- COMPLETION MESSAGE
-- ===========================================

DO $$
BEGIN
    RAISE NOTICE 'Database setup completed successfully!';
    RAISE NOTICE 'Tables created: user_configurations, shows, show_instances';
    RAISE NOTICE 'RLS enabled on all tables with appropriate policies';
    RAISE NOTICE 'Indexes created for optimal performance';
END $$;
