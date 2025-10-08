-- ===========================================
-- SHOW MANAGEMENT SYSTEM DATABASE SCHEMA
-- ===========================================
-- This file contains the database schema for the show management system
-- Created: 2025-10-07
-- Purpose: Set up shows and show_instances tables with relationships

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

-- Enable RLS on both tables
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

-- Grant permissions
GRANT ALL ON public.shows TO authenticated;
GRANT ALL ON public.show_instances TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_shows_user_id ON public.shows(user_id);
CREATE INDEX IF NOT EXISTS idx_shows_created_at ON public.shows(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_show_instances_show_id ON public.show_instances(show_id);
CREATE INDEX IF NOT EXISTS idx_show_instances_user_id ON public.show_instances(user_id);
CREATE INDEX IF NOT EXISTS idx_show_instances_show_date ON public.show_instances(show_date);

-- ===========================================
-- VERIFY SETUP
-- ===========================================

-- Check if tables were created
SELECT table_name, table_schema 
FROM information_schema.tables 
WHERE table_name IN ('shows', 'show_instances');

-- Check if RLS is enabled
SELECT schemaname, tablename, rowsecurity 
FROM pg_tables 
WHERE tablename IN ('shows', 'show_instances');

-- Check foreign key constraints
SELECT
    tc.table_name, 
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name 
FROM 
    information_schema.table_constraints AS tc 
    JOIN information_schema.key_column_usage AS kcu
      ON tc.constraint_name = kcu.constraint_name
    JOIN information_schema.constraint_column_usage AS ccu
      ON ccu.constraint_name = tc.constraint_name
WHERE constraint_type = 'FOREIGN KEY' 
AND tc.table_name IN ('shows', 'show_instances');

-- Check policies
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual 
FROM pg_policies 
WHERE tablename IN ('shows', 'show_instances')
ORDER BY tablename, policyname;