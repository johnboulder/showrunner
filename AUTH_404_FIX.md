# Fix for 404 Error on Auth Endpoints

## Problem
When trying to sign in, requests to `http://localhost:3001/auth/v1/token?grant_type=password` return 404 with empty response `{}`.

## Root Cause
The Supabase JavaScript client was trying to reach auth endpoints at the **REST API URL** (`http://localhost:3001/auth/v1/*`), but in your Docker setup:
- **PostgREST (REST API)** runs on port `3001` - handles database queries
- **GoTrue (Auth Service)** runs on port `9999` - handles authentication

The auth service is completely separate and the REST API doesn't proxy auth requests.

## Solution Applied

### 1. Updated Supabase Client Configuration
**File**: `app/config/supabase.ts`

Added support for `VITE_SUPABASE_AUTH_URL` environment variable and configured the client to use it:

```typescript
// Read the custom auth URL
const supabaseAuthUrl = readEnv('VITE_SUPABASE_AUTH_URL');

// Configure client with custom auth URL
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
    // Use custom auth URL for local Docker setup
    ...(supabaseAuthUrl && { 
      url: supabaseAuthUrl
    })
  }
})
```

### 2. Environment Configuration
**File**: `.env.local`

Already has the correct configuration:
```env
VITE_SUPABASE_URL=http://localhost:3001        # REST API (PostgREST)
VITE_SUPABASE_AUTH_URL=http://localhost:9999   # Auth API (GoTrue)
VITE_SUPABASE_ANON_KEY=eyJ...                  # JWT key
```

### 3. Fixed Auth Service Startup Issue
**File**: `init.sql`

Removed the simplified `auth.users` table creation that was conflicting with GoTrue's own migration system. GoTrue needs to create its own auth schema with all required columns (`instance_id`, etc.).

## How to Test

### 1. Restart Your Dev Server
The environment variable changes require a restart:
```bash
# Stop your dev server (Ctrl+C if running)
# Then restart:
npm run dev
```

### 2. Verify Services Are Running
```bash
docker compose ps
```

You should see all services running:
- `supabase_db` - Up
- `supabase_auth` - Up (not restarting)
- `supabase_rest` - Up
- `supabase_meta` - Up
- `supabase_studio` - Up

### 3. Test Auth Service Directly
```bash
# Health check
curl http://localhost:9999/health

# Should return something like:
# {"version":"v2.99.0","name":"GoTrue"}
```

### 4. Test Sign Up
```bash
curl -X POST http://localhost:9999/signup \
  -H "Content-Type: application/json" \
  -H "apikey: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

### 5. Try Signing In Through Your App
1. Open your app in the browser
2. Go to the login page
3. Try to sign in or sign up
4. Check the browser DevTools Network tab - you should now see requests going to `http://localhost:9999/auth/v1/...` instead of `http://localhost:3001/auth/v1/...`

## If Auth Service Is Still Restarting

If `docker compose ps` shows the auth service restarting, it means GoTrue can't initialize. Common causes:

### Check Auth Logs
```bash
docker logs supabase_auth --tail 50
```

### Common Issues:

**1. Database Connection Problems**
- Check the database is running: `docker compose ps db`
- Verify connection string in `docker-compose.yml` matches database password

**2. Auth Schema Conflicts**
- If you see errors about `instance_id` column not existing, the auth.users table needs to be dropped
- Run: `docker exec -i supabase_db psql -U postgres -d postgres -c "DROP TABLE IF EXISTS auth.users CASCADE;"`
- Then restart: `docker compose restart auth`

**3. Missing Auth Schema**
- Make sure `init.sql` creates the auth schema: `CREATE SCHEMA IF NOT EXISTS auth;`
- Restart services: `npm run supabase:reset`

## Expected Behavior After Fix

✅ Auth requests go to `http://localhost:9999/auth/v1/*`  
✅ Data requests go to `http://localhost:3001/*`  
✅ Sign up/sign in works through your app  
✅ JWT tokens are properly signed and validated  
✅ No more 404 errors on auth endpoints  

## Architecture Overview

```
Your React App (localhost:3000)
  ↓
  ├─→ Auth Operations → GoTrue (localhost:9999)
  │                     - /auth/v1/signup
  │                     - /auth/v1/token
  │                     - /auth/v1/user
  │
  └─→ Data Operations → PostgREST (localhost:3001)
                        - /shows
                        - /user_roles
                        - /contacts
                        - etc.
```

Both services use the same:
- PostgreSQL database (localhost:5432)
- JWT secret for token signing/verification
- Anon key for public access

## Troubleshooting Commands

```bash
# Check all services
docker compose ps

# View auth service logs
docker logs supabase_auth --tail 50 -f

# View database logs
docker logs supabase_db --tail 50

# Restart just the auth service
docker compose restart auth

# Full reset (deletes all data)
npm run supabase:reset

# Stop all services
npm run supabase:stop

# Start all services
npm run supabase:start
```

## Next Steps

1. **Restart your dev server** to pick up the config changes
2. **Verify services are running** with `docker compose ps`
3. **Test auth in your app** - sign up and sign in should work now
4. If issues persist, check the auth service logs for specific errors

---

**The fix is complete! Your Supabase client will now correctly route auth requests to port 9999 instead of trying to use the REST API on port 3001.**

