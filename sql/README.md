# Showrunner Database SQL Scripts

This directory contains all SQL scripts for setting up and maintaining the Showrunner application database.

## 📋 File Overview

### `00_complete_setup.sql`
**Complete database initialization script**
- Run this file for a fresh database setup
- Contains all tables, policies, indexes, and permissions
- Includes verification queries
- **Use case**: New Supabase project or fresh PostgreSQL database

### `01_initial_setup.sql` 
**Initial user configurations setup**
- Sets up the `user_configurations` table
- Establishes RLS policies for user data isolation
- **Use case**: Legacy setup or incremental migration

### `02_show_management_schema.sql`
**Show management system schema**  
- Creates `shows` and `show_instances` tables
- Establishes relationships and constraints
- Sets up RLS policies for show data
- **Use case**: Adding show management to existing system

## 🗄️ Database Schema

### Tables Created

1. **`user_configurations`**
   - Stores user-specific configuration data
   - JSONB format for flexible data storage
   - User isolation via RLS

2. **`shows`**
   - Main show entities (e.g., "My Comedy Show")
   - Title, description, and metadata
   - One-to-many relationship with show_instances

3. **`show_instances`**  
   - Individual performances of a show
   - Scheduling information (date/time)
   - Optional notes for each performance
   - References both show and user

### Relationships

```
auth.users (Supabase built-in)
    ├── user_configurations (user_id → auth.users.id)
    ├── shows (user_id → auth.users.id)
    └── show_instances (user_id → auth.users.id)

shows
    └── show_instances (show_id → shows.id)
```

## 🔐 Security Features

### Row Level Security (RLS)
All tables have RLS enabled with policies ensuring:
- Users can only see their own data
- Users can only modify their own data
- Proper authentication checks via `auth.uid()`

### Policies Created
- **SELECT**: Users can view their own records
- **INSERT**: Users can create records for themselves  
- **UPDATE**: Users can modify their own records
- **DELETE**: Users can remove their own records

## 📊 Performance Optimizations

### Indexes Created
- `user_id` indexes on all tables for fast user data lookup
- `created_at` indexes for chronological sorting
- `show_date` index for performance scheduling queries
- Foreign key indexes for efficient joins

## 🚀 Usage Instructions

### For New Setup (Recommended)
1. Go to Supabase Dashboard → SQL Editor
2. Create new query
3. Copy and paste `00_complete_setup.sql`
4. Run the script
5. Verify success with the included verification queries

### For Incremental Setup
1. Run `01_initial_setup.sql` first
2. Then run `02_show_management_schema.sql`  
3. Verify each step completes successfully

### Environment Variables Required
Make sure your application has these environment variables configured:
```
REACT_APP_SUPABASE_URL=https://your-project.supabase.co
REACT_APP_SUPABASE_ANON_KEY=your-anon-key
```

## 🔧 Maintenance

### Backup
- These SQL files serve as your schema backup
- Store them in version control
- Update when making schema changes

### Migration
- Create new numbered SQL files for schema changes
- Test migrations on development environment first
- Document breaking changes

## 📝 Notes

- All scripts are idempotent (safe to run multiple times)
- Uses `IF NOT EXISTS` clauses to prevent conflicts
- Compatible with PostgreSQL 13+ and Supabase
- Follows Supabase RLS best practices

## 🆘 Troubleshooting

### Common Issues
1. **Permission denied**: Ensure you're running as project owner in Supabase
2. **RLS policies not working**: Check that `auth.uid()` returns expected user ID
3. **Foreign key errors**: Ensure auth.users table exists (standard in Supabase)

### Verification
Run these queries to verify setup:
```sql
-- Check tables exist
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public';

-- Check RLS is enabled  
SELECT tablename, rowsecurity FROM pg_tables 
WHERE schemaname = 'public';

-- Check policies exist
SELECT tablename, policyname FROM pg_policies;
```

---
**Created**: October 7, 2025  
**Compatible with**: Supabase, PostgreSQL 13+  
**Application**: Showrunner Show Management System