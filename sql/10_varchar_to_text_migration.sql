-- =====================================================
-- MIGRATION: VARCHAR TO TEXT
-- =====================================================
-- PostgreSQL recommendation: Use TEXT instead of VARCHAR
-- TEXT performs better and has no length limitations
-- Created: 2025-12-28
--
-- This migration updates all VARCHAR columns to TEXT across all tables
-- Handles cross-table policy dependencies by dropping ALL policies first

-- =====================================================
-- STEP 1: Store all existing policies
-- =====================================================

CREATE TEMP TABLE IF NOT EXISTS all_policies_backup (
    schemaname TEXT,
    tablename TEXT,
    policyname TEXT,
    policycmd TEXT,
    policyqual TEXT,
    policywithcheck TEXT
);

-- Backup all policies from all tables
INSERT INTO all_policies_backup
SELECT schemaname, tablename, policyname, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public';

-- =====================================================
-- STEP 2: Drop all policies
-- =====================================================

DO $$
DECLARE
    policy_record RECORD;
BEGIN
    FOR policy_record IN
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE schemaname = 'public'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I',
            policy_record.policyname,
            policy_record.schemaname,
            policy_record.tablename);
        RAISE NOTICE 'Dropped policy %.%', policy_record.tablename, policy_record.policyname;
    END LOOP;
END $$;

-- =====================================================
-- STEP 3: Convert ALL VARCHAR columns to TEXT dynamically
-- =====================================================

DO $$
DECLARE
    column_record RECORD;
    converted_count INTEGER := 0;
BEGIN
    -- Loop through all VARCHAR columns in the public schema
    FOR column_record IN
        SELECT table_name, column_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
        AND data_type = 'character varying'
        ORDER BY table_name, column_name
    LOOP
        -- Convert each VARCHAR column to TEXT
        EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I TYPE TEXT',
            column_record.table_name,
            column_record.column_name);

        RAISE NOTICE 'Converted %.% to TEXT',
            column_record.table_name,
            column_record.column_name;

        converted_count := converted_count + 1;
    END LOOP;

    RAISE NOTICE '';
    RAISE NOTICE '✅ Converted % VARCHAR columns to TEXT', converted_count;
END $$;

-- =====================================================
-- STEP 5: Recreate all policies
-- =====================================================

DO $$
DECLARE
    policy_record RECORD;
    policy_def TEXT;
BEGIN
    FOR policy_record IN SELECT * FROM all_policies_backup ORDER BY tablename, policyname LOOP
        -- Build policy creation statement
        policy_def := format('CREATE POLICY %I ON %I.%I FOR %s',
            policy_record.policyname,
            policy_record.schemaname,
            policy_record.tablename,
            policy_record.policycmd);

        IF policy_record.policyqual IS NOT NULL THEN
            policy_def := policy_def || format(' USING (%s)', policy_record.policyqual);
        END IF;

        IF policy_record.policywithcheck IS NOT NULL THEN
            policy_def := policy_def || format(' WITH CHECK (%s)', policy_record.policywithcheck);
        END IF;

        EXECUTE policy_def;
        RAISE NOTICE 'Recreated policy %.%', policy_record.tablename, policy_record.policyname;
    END LOOP;
END $$;

-- =====================================================
-- STEP 5: Cleanup
-- =====================================================

DROP TABLE IF EXISTS all_policies_backup;

-- =====================================================
-- VERIFICATION
-- =====================================================

-- Verify remaining VARCHAR columns
SELECT
    table_name,
    column_name,
    data_type,
    character_maximum_length
FROM information_schema.columns
WHERE table_schema = 'public'
AND data_type = 'character varying'
ORDER BY table_name, column_name;

-- =====================================================
-- COMPLETION MESSAGE
-- =====================================================

DO $$
DECLARE
    varchar_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO varchar_count
    FROM information_schema.columns
    WHERE table_schema = 'public'
    AND data_type = 'character varying';

    IF varchar_count = 0 THEN
        RAISE NOTICE '✅ VARCHAR to TEXT migration completed successfully!';
        RAISE NOTICE '📊 All string columns now use TEXT type';
        RAISE NOTICE '🚀 Better performance and no length limitations';
    ELSE
        RAISE NOTICE '⚠️  Note: % VARCHAR columns still exist (may be intentional or missing from migration)', varchar_count;
        RAISE NOTICE 'Check the verification query results to see which columns remain';
    END IF;
END
$$;



