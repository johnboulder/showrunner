# Local Supabase Setup Guide

## ✅ Complete Setup Checklist

Your local Supabase instance is now fully configured and ready to use!

### What's Running

All Docker containers are up and running:
- ✅ **PostgreSQL Database** - localhost:5432
- ✅ **GoTrue Auth Service** - localhost:9999
- ✅ **PostgREST API** - localhost:3001
- ✅ **Supabase Studio** - localhost:3002
- ✅ **Postgres Meta API** - localhost:8080

### Database Schema

All tables have been created:
- ✅ `user_configurations` - User settings and preferences
- ✅ `shows` - Show entities
- ✅ `show_instances` - Individual show performances
- ✅ `user_roles` - Role-based access control
- ✅ `role_audit_log` - Role change audit trail
- ✅ `performer_profiles` - Performer information
- ✅ `performer_reviews` - Performance reviews
- ✅ `performer_availability` - Booking availability
- ✅ `calendar_events` - Event scheduling
- ✅ `contacts` - Contact management
- ✅ `contact_import_jobs` - Import tracking
- ✅ `booking_notifications` - Notification system
- ✅ `notification_preferences` - User notification settings

### Authentication Configuration

**JWT Configuration:**
- JWT Secret: `super-secret-jwt-token-with-at-least-32-characters-long`
- Anon Key (in `.env.local`): Matches the JWT secret ✅

**Environment Variables (.env.local):**
```env
VITE_SUPABASE_URL=http://localhost:3001
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0
VITE_SUPABASE_AUTH_URL=http://localhost:9999
```

### Admin Permissions

Admins now have full CRUD access to:
- ✅ Create shows for any user (`shows:create`)
- ✅ View all shows
- ✅ Update any show
- ✅ Delete any show
- ✅ Full access to show_instances

Regular users are restricted to their own data.

---

## 🚀 Quick Start Commands

### Start Local Supabase
```bash
npm run supabase:start
```
This will:
1. Start all Docker containers
2. Initialize the database
3. Run all migrations
4. Set up all tables, policies, and functions

### Stop Local Supabase
```bash
npm run supabase:stop
```

### Reset Database (Fresh Start)
```bash
npm run supabase:reset
```
⚠️ This will delete ALL data and recreate the database from scratch.

### View Logs
```bash
npm run supabase:logs
```

### Start App + Supabase Together
```bash
npm run dev:full
```

---

## 🔧 Manual Commands

### Access Database Directly
```bash
docker exec -it supabase_db psql -U postgres -d postgres
```

### Run a Specific Migration
```bash
docker exec -i supabase_db psql -U postgres -d postgres < sql/your-migration.sql
```

### Check Service Status
```bash
docker compose ps
```

---

## 🌐 Access Services

### Supabase Studio (Database Admin UI)
**URL:** http://localhost:3002

Use this to:
- Browse tables and data
- Run SQL queries
- Manage RLS policies
- View logs

**Connection Details for Studio:**
- Host: `db` (or `localhost`)
- Port: `5432`
- Database: `postgres`
- User: `postgres`
- Password: `super-secret-jwt-token-with-at-least-32-characters-long`

### REST API (PostgREST)
**Base URL:** http://localhost:3001

Examples:
```bash
# List all shows (requires auth)
curl http://localhost:3001/shows \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# List all tables (OpenAPI spec)
curl http://localhost:3001/
```

### Auth API (GoTrue)
**Base URL:** http://localhost:9999

Examples:
```bash
# Sign up
curl -X POST http://localhost:9999/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password123"}'

# Sign in
curl -X POST http://localhost:9999/token?grant_type=password \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password123"}'
```

---

## 🧪 Testing the Setup

### 1. Verify Services Are Running
```bash
docker compose ps
```
All containers should show "Up" or "Running".

### 2. Test Database Connection
```bash
docker exec -i supabase_db psql -U postgres -d postgres -c "SELECT COUNT(*) FROM pg_tables WHERE schemaname = 'public';"
```
Should return 13 tables.

### 3. Test REST API
```bash
curl http://localhost:3001/
```
Should return OpenAPI specification JSON.

### 4. Test Auth API
```bash
curl http://localhost:9999/health
```
Should return health status.

---

## 🐛 Troubleshooting

### "JWSError JWSInvalidSignature" when logging in
✅ **Fixed!** The JWT secrets are now aligned between:
- `docker-compose.yml` services
- `.env.local` configuration

### Services won't start
```bash
# Check Docker is running
docker info

# View detailed logs
docker compose logs

# Reset everything
npm run supabase:reset
```

### Database connection errors
```bash
# Check if database is ready
docker exec -i supabase_db pg_isready -U postgres

# Restart database
docker compose restart db
```

### Port conflicts
If ports 5432, 9999, 3001, 3002, or 8080 are already in use:
1. Stop conflicting services
2. Or edit `docker-compose.yml` to use different ports

---

## 📝 Development Workflow

### Typical Development Session

1. **Start Supabase:**
   ```bash
   npm run supabase:start
   ```

2. **Start your dev server:**
   ```bash
   npm run dev
   ```
   
   Or combine both:
   ```bash
   npm run dev:full
   ```

3. **Access Studio:** http://localhost:3002 to view/manage data

4. **Code & Test:** Your app will connect to local Supabase automatically

5. **Stop when done:**
   ```bash
   npm run supabase:stop
   ```

### Creating New Migrations

1. Create SQL file: `sql/09_your_migration.sql`
2. Add to migration list in `scripts/start-supabase.sh`
3. Run: `npm run supabase:reset` to test

---

## 🔐 Security Notes

⚠️ **Local Development Only**

The current configuration is for **local development** only:
- JWT secret is hardcoded
- Auto-confirm emails enabled
- No SMTP configured
- Studio has direct database access

**Before deploying to production:**
1. Use proper JWT secrets (generate unique, secure keys)
2. Configure SMTP for real emails
3. Disable auto-confirm
4. Set up proper SSL/TLS
5. Use environment-specific configuration

---

## 📚 Next Steps

### Switch Between Local and Cloud

Your `.env.local` has both configurations saved:
```env
# Currently using LOCAL (uncomment to use)
VITE_SUPABASE_URL=http://localhost:3001
VITE_SUPABASE_ANON_KEY=eyJ...local-key

# Cloud Supabase (commented out)
# VITE_SUPABASE_URL=https://nuimrguzlsphgbudocvf.supabase.co
# VITE_SUPABASE_ANON_KEY=eyJ...cloud-key
```

To switch to cloud:
1. Comment out local variables
2. Uncomment cloud variables
3. Restart your dev server

### Apply Migrations to Cloud

To sync your local schema to cloud Supabase:

1. **Via Supabase Dashboard:**
   - Go to SQL Editor
   - Run each migration file in order

2. **Via Supabase CLI:**
   ```bash
   supabase link --project-ref your-project-ref
   supabase db push
   ```

---

## ✨ Summary

You now have a **fully functional local Supabase instance** with:
- ✅ All services running
- ✅ Complete database schema
- ✅ Role-based access control
- ✅ Admin permissions for show management
- ✅ Proper JWT configuration
- ✅ Easy start/stop/reset commands
- ✅ Studio UI for database management

**Your app is ready for local development! 🎉**

