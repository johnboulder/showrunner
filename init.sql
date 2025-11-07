-- =====================================================
-- BASIC POSTGRES SETUP
-- This file runs when PostgreSQL first starts
-- GoTrue will then create the auth schema
-- =====================================================

-- Create the auth schema for GoTrue
CREATE SCHEMA IF NOT EXISTS auth;

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create anon and authenticated roles for RLS
-- These will be used by both GoTrue and our application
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

-- Note: The auth schema, auth.users table, and auth.uid()/auth.role() functions
-- will be created by GoTrue when it starts up.
-- After GoTrue initializes, you can manually run init-app.sql to create application tables.
