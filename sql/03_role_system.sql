-- ==========================================
-- ROLE SYSTEM EXTENSION FOR SHOWRUNNER APP
-- ==========================================
-- This extends the existing database schema with role-based access control
-- Created: 2025-10-10
-- Dependencies: Existing 00_complete_setup.sql must be run first
-- 
-- This script adds role management on top of existing user_configurations,
-- shows, and show_instances tables while preserving all existing data

-- ==========================================
-- USER ROLE MANAGEMENT SYSTEM
-- ==========================================

-- Create user roles table with comprehensive audit support
CREATE TABLE IF NOT EXISTS public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'moderator', 'producer', 'performer')),
    assigned_by UUID REFERENCES auth.users(id),
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true,
    notes TEXT,
    
    -- Constraints to ensure data integrity
    CHECK (assigned_by != user_id OR role = 'producer') -- Prevent self-assignment except default producer
);

-- Create comprehensive role change audit trail
CREATE TABLE IF NOT EXISTS public.role_audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id),
    old_role VARCHAR(20),
    new_role VARCHAR(20) NOT NULL CHECK (new_role IN ('admin', 'moderator', 'producer', 'performer')),
    changed_by UUID NOT NULL REFERENCES auth.users(id),
    changed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    reason TEXT,
    ip_address INET,
    user_agent TEXT
);

-- ==========================================
-- ROW LEVEL SECURITY POLICIES
-- ==========================================

-- Enable RLS on role management tables
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_audit_log ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own role
CREATE POLICY "Users can view own role" ON public.user_roles
    FOR SELECT USING (user_id = auth.uid());

-- Policy: Admins can manage all roles
CREATE POLICY "Admins can manage roles" ON public.user_roles
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles ur 
            WHERE ur.user_id = auth.uid() 
            AND ur.role = 'admin' 
            AND ur.is_active = true
        )
    );

-- Policy: Moderators can view producer/performer roles (read-only)
CREATE POLICY "Moderators can view some roles" ON public.user_roles
    FOR SELECT USING (
        role IN ('producer', 'performer') AND
        EXISTS (
            SELECT 1 FROM public.user_roles ur 
            WHERE ur.user_id = auth.uid() 
            AND ur.role IN ('admin', 'moderator') 
            AND ur.is_active = true
        )
    );

-- Policy: Only admins can view audit log (sensitive information)
CREATE POLICY "Admins can view audit log" ON public.role_audit_log
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.user_roles ur 
            WHERE ur.user_id = auth.uid() 
            AND ur.role = 'admin' 
            AND ur.is_active = true
        )
    );

-- Policy: System can insert audit entries (for triggers)
CREATE POLICY "System can insert audit entries" ON public.role_audit_log
    FOR INSERT WITH CHECK (true);

-- ==========================================
-- AUTOMATIC ROLE ASSIGNMENT FOR NEW USERS  
-- ==========================================

-- Function to assign default producer role to new users
CREATE OR REPLACE FUNCTION public.assign_default_role()
RETURNS TRIGGER AS $$
BEGIN
    -- Insert default producer role for new user
    INSERT INTO public.user_roles (user_id, role, assigned_by, notes)
    VALUES (NEW.id, 'producer', NEW.id, 'Default role assigned at registration');
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to automatically assign producer role to new users
DROP TRIGGER IF EXISTS assign_default_role_trigger ON auth.users;
CREATE TRIGGER assign_default_role_trigger
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.assign_default_role();

-- ==========================================
-- ROLE CHANGE AUDIT TRIGGER
-- ==========================================

-- Function to log role changes automatically
CREATE OR REPLACE FUNCTION public.log_role_changes()
RETURNS TRIGGER AS $$
BEGIN
    -- Log role changes for audit trail
    IF TG_OP = 'UPDATE' AND OLD.role != NEW.role THEN
        INSERT INTO public.role_audit_log (user_id, old_role, new_role, changed_by, reason)
        VALUES (NEW.user_id, OLD.role, NEW.role, auth.uid(), 'Role updated');
    ELSIF TG_OP = 'INSERT' THEN
        INSERT INTO public.role_audit_log (user_id, old_role, new_role, changed_by, reason)
        VALUES (NEW.user_id, NULL, NEW.role, COALESCE(NEW.assigned_by, NEW.user_id), 'Role assigned');
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to automatically log role changes
DROP TRIGGER IF EXISTS log_role_changes_trigger ON public.user_roles;
CREATE TRIGGER log_role_changes_trigger
    AFTER INSERT OR UPDATE ON public.user_roles
    FOR EACH ROW
    EXECUTE FUNCTION public.log_role_changes();

-- ==========================================
-- PERMISSIONS AND INDEXES
-- ==========================================

-- Grant appropriate permissions (following existing pattern)
GRANT ALL ON public.user_roles TO authenticated;
GRANT ALL ON public.role_audit_log TO authenticated;

-- Grant usage on sequences
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Performance indexes for role system
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id_active 
ON public.user_roles(user_id, role) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_user_roles_role_active 
ON public.user_roles(role) WHERE is_active = true;

-- Ensure only one active role per user (partial unique index)
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_roles_unique_active
ON public.user_roles(user_id) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_role_audit_log_user_id 
ON public.role_audit_log(user_id);

CREATE INDEX IF NOT EXISTS idx_role_audit_log_changed_at 
ON public.role_audit_log(changed_at DESC);

-- ==========================================
-- HELPER FUNCTIONS FOR ROLE CHECKING
-- ==========================================

-- Function to get user's current active role
CREATE OR REPLACE FUNCTION public.get_user_role(user_uuid UUID DEFAULT auth.uid())
RETURNS VARCHAR(20) AS $$
DECLARE
    user_role VARCHAR(20);
BEGIN
    SELECT role INTO user_role 
    FROM public.user_roles 
    WHERE user_id = user_uuid AND is_active = true;
    
    RETURN COALESCE(user_role, 'producer'); -- Default to producer if no role assigned
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if user has specific role or higher
CREATE OR REPLACE FUNCTION public.user_has_role_or_higher(
    required_role VARCHAR(20), 
    user_uuid UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN AS $$
DECLARE
    user_role VARCHAR(20);
    role_hierarchy INTEGER;
    required_hierarchy INTEGER;
BEGIN
    user_role := public.get_user_role(user_uuid);
    
    -- Define role hierarchy (higher number = more permissions)
    role_hierarchy := CASE user_role
        WHEN 'admin' THEN 4
        WHEN 'moderator' THEN 3
        WHEN 'producer' THEN 2
        WHEN 'performer' THEN 1
        ELSE 0
    END;
    
    required_hierarchy := CASE required_role
        WHEN 'admin' THEN 4
        WHEN 'moderator' THEN 3
        WHEN 'producer' THEN 2
        WHEN 'performer' THEN 1
        ELSE 0
    END;
    
    RETURN role_hierarchy >= required_hierarchy;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==========================================
-- MIGRATE EXISTING USERS TO PRODUCER ROLE
-- ==========================================

-- Assign producer role to all existing users who don't have a role
INSERT INTO public.user_roles (user_id, role, assigned_by, notes)
SELECT 
    au.id,
    'producer',
    au.id,
    'Migrated existing user to producer role'
FROM auth.users au
LEFT JOIN public.user_roles ur ON au.id = ur.user_id AND ur.is_active = true
WHERE ur.id IS NULL;

-- ==========================================
-- VERIFICATION QUERIES
-- ==========================================

-- Verify role system tables were created
SELECT table_name, table_schema 
FROM information_schema.tables 
WHERE table_name IN ('user_roles', 'role_audit_log')
AND table_schema = 'public';

-- Verify RLS is enabled
SELECT schemaname, tablename, rowsecurity 
FROM pg_tables 
WHERE tablename IN ('user_roles', 'role_audit_log');

-- Check that existing users got producer roles
SELECT 
    COUNT(*) as total_users,
    COUNT(ur.id) as users_with_roles
FROM auth.users au
LEFT JOIN public.user_roles ur ON au.id = ur.user_id AND ur.is_active = true;

-- Verify role hierarchy function works
SELECT public.user_has_role_or_higher('producer') as can_access_producer_features;

-- ==========================================
-- COMPLETION MESSAGE
-- ==========================================

DO $$
BEGIN
    RAISE NOTICE '✅ Role system extension completed successfully!';
    RAISE NOTICE '📊 Tables: user_roles, role_audit_log created';
    RAISE NOTICE '🔒 RLS policies active with role-based access';
    RAISE NOTICE '🔄 Triggers: auto role assignment and audit logging';
    RAISE NOTICE '👤 Existing users migrated to producer role';
    RAISE NOTICE '⚡ Helper functions for role checking available';
    RAISE NOTICE '';
    RAISE NOTICE 'Next step: Run 04_performer_profiles.sql';
END $$;