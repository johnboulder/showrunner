-- =====================================================
-- APPLICATION SCHEMA INITIALIZATION
-- This file is run AFTER GoTrue has initialized the auth schema
-- =====================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create anon and authenticated roles if they don't exist
-- (GoTrue should have created these, but we'll ensure they exist)
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'anon') THEN
        CREATE ROLE anon NOLOGIN NOINHERIT;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'authenticated') THEN
        CREATE ROLE authenticated NOLOGIN NOINHERIT;
    END IF;
END
$$;

-- =====================================================
-- APPLICATION TABLES
-- =====================================================

-- Create user configurations table
CREATE TABLE IF NOT EXISTS public.user_configurations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    configuration_name VARCHAR(255) NOT NULL,
    configuration_data JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on user_configurations
ALTER TABLE public.user_configurations ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_configurations
CREATE POLICY "Users can view their own configurations" ON public.user_configurations
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own configurations" ON public.user_configurations
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own configurations" ON public.user_configurations
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own configurations" ON public.user_configurations
    FOR DELETE USING (auth.uid() = user_id);

-- =====================================================
-- SHOW MANAGEMENT TABLES
-- =====================================================

-- Create shows table
CREATE TABLE IF NOT EXISTS public.shows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    notes TEXT,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    venue_address TEXT,
    default_invite_message TEXT,
    default_set_duration_minutes INTEGER DEFAULT 5,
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

-- Enable RLS on show tables
ALTER TABLE public.shows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.show_instances ENABLE ROW LEVEL SECURITY;

-- RLS Policies for shows table
CREATE POLICY "Users can view their own shows" ON public.shows
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own shows" ON public.shows
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own shows" ON public.shows
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own shows" ON public.shows
    FOR DELETE USING (auth.uid() = user_id);

-- RLS Policies for show_instances table
CREATE POLICY "Users can view their own show instances" ON public.show_instances
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own show instances" ON public.show_instances
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own show instances" ON public.show_instances
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own show instances" ON public.show_instances
    FOR DELETE USING (auth.uid() = user_id);

-- =====================================================
-- PERFORMER TABLES
-- =====================================================

-- Create performers table
CREATE TABLE IF NOT EXISTS public.performers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(20),
    bio TEXT,
    website_url VARCHAR(500),
    social_media JSONB DEFAULT '{}',
    preferred_contact_method VARCHAR(10) DEFAULT 'email' 
        CHECK (preferred_contact_method IN ('email', 'phone', 'both')),
    status VARCHAR(20) DEFAULT 'active' 
        CHECK (status IN ('active', 'inactive', 'pending')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create show_instance_performers table
CREATE TABLE IF NOT EXISTS public.show_instance_performers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    show_instance_id UUID NOT NULL REFERENCES public.show_instances(id) ON DELETE CASCADE,
    performer_id UUID NOT NULL REFERENCES public.performers(id) ON DELETE CASCADE,
    performer_name VARCHAR(255) NOT NULL,
    performance_order INTEGER NOT NULL DEFAULT 1,
    set_duration_minutes INTEGER NOT NULL DEFAULT 5,
    role VARCHAR(20) DEFAULT 'comedian' 
        CHECK (role IN ('comedian', 'host', 'feature', 'headliner', 'guest')),
    status VARCHAR(20) DEFAULT 'invited' 
        CHECK (status IN ('invited', 'confirmed', 'declined', 'no_show')),
    invited_at TIMESTAMP WITH TIME ZONE,
    confirmed_at TIMESTAMP WITH TIME ZONE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(show_instance_id, performer_id)
);

-- Enable RLS on performer tables
ALTER TABLE public.performers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.show_instance_performers ENABLE ROW LEVEL SECURITY;

-- RLS Policies for performers table
CREATE POLICY "Users can view performers in their shows" ON public.performers
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.show_instance_performers sip
            JOIN public.show_instances si ON sip.show_instance_id = si.id
            WHERE sip.performer_id = performers.id
            AND si.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can create performers" ON public.performers
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can update performers in their shows" ON public.performers
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.show_instance_performers sip
            JOIN public.show_instances si ON sip.show_instance_id = si.id
            WHERE sip.performer_id = performers.id
            AND si.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can delete performers in their shows" ON public.performers
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM public.show_instance_performers sip
            JOIN public.show_instances si ON sip.show_instance_id = si.id
            WHERE sip.performer_id = performers.id
            AND si.user_id = auth.uid()
        )
    );

-- RLS Policies for show_instance_performers table
CREATE POLICY "Users can view their own performer assignments" ON public.show_instance_performers
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.show_instances si 
            WHERE si.id = show_instance_performers.show_instance_id 
            AND si.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can insert performer assignments for their shows" ON public.show_instance_performers
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.show_instances si 
            WHERE si.id = show_instance_performers.show_instance_id 
            AND si.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can update performer assignments for their shows" ON public.show_instance_performers
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.show_instances si 
            WHERE si.id = show_instance_performers.show_instance_id 
            AND si.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can delete performer assignments for their shows" ON public.show_instance_performers
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM public.show_instances si 
            WHERE si.id = show_instance_performers.show_instance_id 
            AND si.user_id = auth.uid()
        )
    );

-- =====================================================
-- INDEXES
-- =====================================================

-- User configurations indexes
CREATE INDEX IF NOT EXISTS idx_user_configurations_user_id ON public.user_configurations(user_id);

-- Show indexes
CREATE INDEX IF NOT EXISTS idx_shows_user_id ON public.shows(user_id);
CREATE INDEX IF NOT EXISTS idx_shows_created_at ON public.shows(created_at DESC);

-- Show instances indexes
CREATE INDEX IF NOT EXISTS idx_show_instances_show_id ON public.show_instances(show_id);
CREATE INDEX IF NOT EXISTS idx_show_instances_user_id ON public.show_instances(user_id);
CREATE INDEX IF NOT EXISTS idx_show_instances_show_date ON public.show_instances(show_date);

-- Performer indexes
CREATE INDEX IF NOT EXISTS idx_performers_status ON public.performers(status);
CREATE INDEX IF NOT EXISTS idx_performers_name ON public.performers(name);

-- Performer assignment indexes
CREATE INDEX IF NOT EXISTS idx_show_instance_performers_show_instance_id ON public.show_instance_performers(show_instance_id);
CREATE INDEX IF NOT EXISTS idx_show_instance_performers_performer_id ON public.show_instance_performers(performer_id);
CREATE INDEX IF NOT EXISTS idx_show_instance_performers_performance_order ON public.show_instance_performers(show_instance_id, performance_order);
CREATE INDEX IF NOT EXISTS idx_show_instance_performers_status ON public.show_instance_performers(status);

-- =====================================================
-- PERMISSIONS
-- =====================================================

-- Grant permissions on public schema and all tables
GRANT USAGE ON SCHEMA public TO anon, authenticated, postgres;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- Grant permissions on specific tables
GRANT ALL ON public.user_configurations TO anon, authenticated;
GRANT ALL ON public.shows TO anon, authenticated;
GRANT ALL ON public.show_instances TO anon, authenticated;
GRANT ALL ON public.performers TO anon, authenticated;
GRANT ALL ON public.show_instance_performers TO anon, authenticated;
