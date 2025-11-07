-- Quick fix: Create missing performers and show_instance_performers tables
-- Run this if you need to add the tables to an existing database

-- Create performers table (no user_id required - performers don't need to be registered users)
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

-- Create the show_instance_performers table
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

-- Enable RLS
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

-- Create policies for show_instance_performers
CREATE POLICY "Users can view their own performer assignments" ON public.show_instance_performers
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.show_instances si 
            WHERE si.id = show_instance_performers.show_instance_id 
            AND si.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can manage performer assignments for their shows" ON public.show_instance_performers
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.show_instances si 
            WHERE si.id = show_instance_performers.show_instance_id 
            AND si.user_id = auth.uid()
        )
    );

-- Grant permissions
GRANT ALL ON public.performers TO authenticated;
GRANT ALL ON public.show_instance_performers TO authenticated;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_performers_status ON public.performers(status);
CREATE INDEX IF NOT EXISTS idx_performers_name ON public.performers(name);
CREATE INDEX IF NOT EXISTS idx_show_instance_performers_show_instance_id ON public.show_instance_performers(show_instance_id);
CREATE INDEX IF NOT EXISTS idx_show_instance_performers_performer_id ON public.show_instance_performers(performer_id);