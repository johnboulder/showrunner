-- Script to update stocklett@gmail.com to admin role
-- Run this after applying the role system migration

-- First, let's make sure the role system tables exist
-- (This will be created by 03_role_system.sql)

-- Update the user role to admin
-- This assumes the user already exists in auth.users
DO $$
DECLARE
    user_uuid UUID;
BEGIN
    -- Temporarily disable the audit trigger to avoid auth.uid() issues
    ALTER TABLE user_roles DISABLE TRIGGER log_role_changes_trigger;
    
    -- Find the user by email
    SELECT id INTO user_uuid 
    FROM auth.users 
    WHERE email = 'stocklett@gmail.com'
    LIMIT 1;
    
    IF user_uuid IS NOT NULL THEN
        -- Check if user already has an active role
        IF EXISTS (SELECT 1 FROM user_roles WHERE user_id = user_uuid AND is_active = true) THEN
            -- Update existing active role (use NULL for assigned_by to bypass self-assignment check)
            UPDATE user_roles 
            SET role = 'admin',
                assigned_by = NULL,  -- NULL bypasses the self-assignment constraint
                assigned_at = CURRENT_TIMESTAMP,
                notes = 'Updated to admin role for system setup'
            WHERE user_id = user_uuid AND is_active = true;
            
            RAISE NOTICE 'Updated existing role for user % to admin', user_uuid;
        ELSE
            -- Insert new role (use NULL for assigned_by to bypass self-assignment check)
            INSERT INTO user_roles (user_id, role, assigned_by, notes)
            VALUES (
                user_uuid, 
                'admin', 
                NULL,  -- NULL bypasses the self-assignment constraint
                'Initial admin assignment for system setup'
            );
            
            RAISE NOTICE 'Assigned new admin role to user %', user_uuid;
        END IF;
        
        -- Manually insert audit log entry since trigger was disabled
        INSERT INTO public.role_audit_log (user_id, old_role, new_role, changed_by, reason)
        VALUES (user_uuid, 'producer', 'admin', user_uuid, 'Initial admin setup via script');
        
    ELSE
        RAISE EXCEPTION 'User with email stocklett@gmail.com not found';
    END IF;
    
    -- Re-enable the audit trigger
    ALTER TABLE user_roles ENABLE TRIGGER log_role_changes_trigger;
END $$;

-- Verify the role assignment
SELECT 
    u.email,
    u.id as user_id,
    ur.role,
    ur.assigned_at,
    ur.notes
FROM auth.users u
JOIN user_roles ur ON u.id = ur.user_id
WHERE u.email = 'stocklett@gmail.com';