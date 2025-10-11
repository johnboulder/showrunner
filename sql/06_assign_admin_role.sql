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
    -- Find the user by email
    SELECT id INTO user_uuid 
    FROM auth.users 
    WHERE email = 'stocklett@gmail.com'
    LIMIT 1;
    
    IF user_uuid IS NOT NULL THEN
        -- Insert or update the user role
        INSERT INTO user_roles (user_id, role, assigned_by, notes)
        VALUES (
            user_uuid, 
            'admin', 
            user_uuid,  -- Self-assigned for initial setup
            'Initial admin assignment for system setup'
        )
        ON CONFLICT (user_id) 
        DO UPDATE SET 
            role = 'admin',
            assigned_by = user_uuid,
            assigned_at = CURRENT_TIMESTAMP,
            notes = 'Updated to admin role for system setup';
        
        RAISE NOTICE 'Successfully updated user % to admin role', user_uuid;
    ELSE
        RAISE EXCEPTION 'User with email stocklett@gmail.com not found';
    END IF;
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