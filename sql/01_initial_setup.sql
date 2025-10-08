-- ===========================================
-- INITIAL SUPABASE DATABASE SETUP
-- ===========================================
-- This file contains the initial setup for user configurations
-- Created: 2025-10-07
-- Purpose: Set up user configurations table and RLS policies

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create user_configurations table in the public schema
CREATE TABLE IF NOT EXISTS public.user_configurations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    configuration_name VARCHAR(255) NOT NULL,
    configuration_data JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.user_configurations ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for user_configurations table
CREATE POLICY "Users can view their own configurations" 
ON public.user_configurations
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own configurations" 
ON public.user_configurations
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own configurations" 
ON public.user_configurations
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own configurations" 
ON public.user_configurations
FOR DELETE 
USING (auth.uid() = user_id);

-- Grant permissions to authenticated users
GRANT ALL ON public.user_configurations TO authenticated;
GRANT ALL ON public.user_configurations TO anon;

-- Grant usage on sequences
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon;

-- Create an index for better performance
CREATE INDEX IF NOT EXISTS idx_user_configurations_user_id 
ON public.user_configurations(user_id);

CREATE INDEX IF NOT EXISTS idx_user_configurations_created_at 
ON public.user_configurations(created_at DESC);

-- ===========================================
-- VERIFY SETUP
-- ===========================================

-- Check if table was created
SELECT table_name, table_schema 
FROM information_schema.tables 
WHERE table_name = 'user_configurations';

-- Check if RLS is enabled
SELECT schemaname, tablename, rowsecurity 
FROM pg_tables 
WHERE tablename = 'user_configurations';

-- Check policies
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual 
FROM pg_policies 
WHERE tablename = 'user_configurations';