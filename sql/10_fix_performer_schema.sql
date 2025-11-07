-- =====================================================
-- FIX PERFORMER SCHEMA - Remove user_id requirement
-- =====================================================
-- This migration fixes the performer tables to remove the user_id requirement
-- Performers don't need to be registered users - they're just people who perform
-- Created: 2025-11-05
-- Fixes: "Could not find the 'user_id' column" error

-- First, drop existing policies that reference user_id
DROP POLICY IF EXISTS "Users can view their own performers" ON public.performers;
DROP POLICY IF EXISTS "Users can insert their own performers" ON public.performers;
DROP POLICY IF EXISTS "Users can update their own performers" ON public.performers;
DROP POLICY IF EXISTS "Users can delete their own performers" ON public.performers;

-- Drop the index on user_id before dropping the column
DROP INDEX IF EXISTS public.idx_performers_user_id;

-- Remove the user_id column and its foreign key constraint
ALTER TABLE public.performers DROP COLUMN IF EXISTS user_id;

-- Create new RLS policies based on show ownership through performer assignments
-- Users can view performers that are assigned to their shows
CREATE POLICY "Users can view performers in their shows" ON public.performers
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.show_instance_performers sip
            JOIN public.show_instances si ON sip.show_instance_id = si.id
            WHERE sip.performer_id = performers.id
            AND si.user_id = auth.uid()
        )
    );

-- Users can create new performers (no restriction needed)
CREATE POLICY "Users can create performers" ON public.performers
    FOR INSERT WITH CHECK (true);

-- Users can update performers that are in their shows
CREATE POLICY "Users can update performers in their shows" ON public.performers
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.show_instance_performers sip
            JOIN public.show_instances si ON sip.show_instance_id = si.id
            WHERE sip.performer_id = performers.id
            AND si.user_id = auth.uid()
        )
    );

-- Users can delete performers that are only in their shows
CREATE POLICY "Users can delete performers in their shows" ON public.performers
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM public.show_instance_performers sip
            JOIN public.show_instances si ON sip.show_instance_id = si.id
            WHERE sip.performer_id = performers.id
            AND si.user_id = auth.uid()
        )
    );

-- Ensure RLS is still enabled (should already be enabled from previous migration)
ALTER TABLE public.performers ENABLE ROW LEVEL SECURITY;

-- Verify the show_instance_performers policies exist (they should from migration 8/9)
-- If not, create them
DO $$
BEGIN
    -- Check if the policy exists, if not create it
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'show_instance_performers' 
        AND policyname = 'Users can view their own performer assignments'
    ) THEN
        CREATE POLICY "Users can view their own performer assignments" ON public.show_instance_performers
            FOR SELECT USING (
                EXISTS (
                    SELECT 1 FROM public.show_instances si 
                    WHERE si.id = show_instance_performers.show_instance_id 
                    AND si.user_id = auth.uid()
                )
            );
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'show_instance_performers' 
        AND policyname = 'Users can manage performer assignments for their shows'
    ) THEN
        CREATE POLICY "Users can manage performer assignments for their shows" ON public.show_instance_performers
            FOR ALL USING (
                EXISTS (
                    SELECT 1 FROM public.show_instances si 
                    WHERE si.id = show_instance_performers.show_instance_id 
                    AND si.user_id = auth.uid()
                )
            );
    END IF;
END
$$;