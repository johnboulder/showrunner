-- =====================================================
-- PERFORMER TABLES FOR SHOW MANAGEMENT
-- =====================================================
-- This adds the missing performers and show_instance_performers tables
-- that the application expects
-- Created: 2025-11-05
-- Dependencies: Must be run after existing schema files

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

-- Create show_instance_performers table for linking performers to show instances
CREATE TABLE IF NOT EXISTS public.show_instance_performers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    show_instance_id UUID NOT NULL REFERENCES public.show_instances(id) ON DELETE CASCADE,
    performer_id UUID NOT NULL REFERENCES public.performers(id) ON DELETE CASCADE,
    performer_name VARCHAR(255) NOT NULL, -- Denormalized for performance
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
    
    -- Ensure unique assignment per performer per show instance
    UNIQUE(show_instance_id, performer_id)
);

-- Enable RLS on both tables
ALTER TABLE public.performers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.show_instance_performers ENABLE ROW LEVEL SECURITY;

-- RLS Policies for performers table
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

-- RLS Policies for show_instance_performers table
-- Users can view assignments for their own show instances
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

-- Grant permissions
GRANT ALL ON public.performers TO authenticated;
GRANT ALL ON public.show_instance_performers TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_performers_status ON public.performers(status);
CREATE INDEX IF NOT EXISTS idx_performers_name ON public.performers(name);

CREATE INDEX IF NOT EXISTS idx_show_instance_performers_show_instance_id ON public.show_instance_performers(show_instance_id);
CREATE INDEX IF NOT EXISTS idx_show_instance_performers_performer_id ON public.show_instance_performers(performer_id);
CREATE INDEX IF NOT EXISTS idx_show_instance_performers_performance_order ON public.show_instance_performers(show_instance_id, performance_order);
CREATE INDEX IF NOT EXISTS idx_show_instance_performers_status ON public.show_instance_performers(status);

-- Create trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_performers_updated_at 
    BEFORE UPDATE ON public.performers 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_show_instance_performers_updated_at 
    BEFORE UPDATE ON public.show_instance_performers 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Trigger to automatically set performer_name from performers table
CREATE OR REPLACE FUNCTION set_performer_name()
RETURNS TRIGGER AS $$
BEGIN
    -- Set performer_name from the performers table if not provided
    IF NEW.performer_name IS NULL OR NEW.performer_name = '' THEN
        SELECT name INTO NEW.performer_name 
        FROM public.performers 
        WHERE id = NEW.performer_id;
    END IF;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER set_performer_name_trigger
    BEFORE INSERT OR UPDATE ON public.show_instance_performers
    FOR EACH ROW EXECUTE FUNCTION set_performer_name();