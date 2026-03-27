-- Migration 17: Add get_user_id_by_email SECURITY DEFINER function
-- Required by feature 007-org-switch-management for the "add user by email" flow.
-- Allows authenticated users to check whether an email has an existing account
-- without exposing auth.users directly or requiring the service role key.

CREATE OR REPLACE FUNCTION public.get_user_id_by_email(lookup_email TEXT)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM auth.users WHERE email = lookup_email LIMIT 1;
$$;

-- Restrict execution to authenticated users only (not anon)
REVOKE ALL ON FUNCTION public.get_user_id_by_email(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_user_id_by_email(TEXT) TO authenticated;
