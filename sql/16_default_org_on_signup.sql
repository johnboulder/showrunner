-- =====================================================
-- Migration 16: Default Organization on Signup
-- =====================================================
-- Changes the assign_default_role() trigger to create a
-- default organization for each new user and add them as
-- producer-admin, instead of assigning a performer role.
-- =====================================================

-- Update the trigger function
CREATE OR REPLACE FUNCTION public.assign_default_role()
RETURNS TRIGGER AS $$
DECLARE
    new_org_id UUID;
    org_name TEXT;
BEGIN
    -- Build a default org name from the email local part
    org_name := COALESCE(split_part(NEW.email, '@', 1), 'user') || '''s Organization';

    -- Insert the default org, handling potential name collision
    BEGIN
        INSERT INTO public.organizations (name, description, created_by)
        VALUES (org_name, 'Default organization', NEW.id)
        RETURNING id INTO new_org_id;
    EXCEPTION WHEN unique_violation THEN
        org_name := org_name || ' ' || LEFT(NEW.id::TEXT, 8);
        INSERT INTO public.organizations (name, description, created_by)
        VALUES (org_name, 'Default organization', NEW.id)
        RETURNING id INTO new_org_id;
    END;

    -- Make the user a producer-admin of their new org
    INSERT INTO public.organization_members (org_id, user_id, role)
    VALUES (new_org_id, NEW.id, 'producer-admin');

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
