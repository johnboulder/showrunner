# Quickstart Guide: Local Supabase Development Environment

**Feature**: Local Supabase Development Environment  
**Purpose**: Get developers up and running with local Supabase in under 10 minutes  
**Last Updated**: 2026-02-22

## Prerequisites Check

Before starting, ensure you have:

- **Node.js 18+**: `node --version` should show v18 or higher
- **Docker Desktop**: Download from [docker.com](https://www.docker.com/products/docker-desktop)
- **Git**: For version control (`git --version`)
- **~500MB disk space**: For Docker images and database
- **~2GB memory**: Allocated to Docker

**Quick validation**:
```bash
# Run this to check all prerequisites
npm run db:check
```

## Installation (One-Time Setup)

### Step 1: Clone Repository
```bash
git clone <your-repo-url>
cd showrunner
npm install
```

### Step 2: Initialize Local Supabase
```bash
npm run db:init
```

This command will:
- ✅ Check Docker is installed and running
- ✅ Install Supabase CLI if needed
- ✅ Initialize Supabase configuration
- ✅ Start Docker services (Postgres, Auth, REST API, Admin UI)
- ✅ Apply all database migrations
- ✅ Seed test data

**Expected output** (takes ~2-3 minutes on first run):
```
🚀 Initializing local Supabase environment...
🔍 Checking prerequisites...
🐳 Starting Docker services (this may take a minute)...
⏳ Waiting for database to be ready...
📦 Applying database migrations...
🌱 Seeding test data...

✅ Local Supabase initialized successfully!

API URL: http://127.0.0.1:54321
DB URL: postgresql://postgres:postgres@127.0.0.1:54322/postgres
Studio URL: http://localhost:54323
Inbucket URL: http://localhost:54324

Next steps:
  1. Start the development server: npm run dev
  2. Open browser: http://localhost:5173
  3. Login with test@example.com / test123456
  4. View database: http://localhost:54323
```

### Step 3: Start Development Server
```bash
npm run dev
```

Your app will be available at: **http://localhost:5173**

### Step 4: Login
- **Email**: `test@example.com`
- **Password**: `test123456`

You can now start developing! The Supabase services will restart automatically when you restart your dev server.

---

## Daily Development Workflow

### Starting Work for the Day
```bash
# Start Supabase (if not already running)
npm run db:start

# In another terminal, start the dev server
npm run dev
```

### Stopping Work
```bash
# Stop the development server (Ctrl+C in the terminal)

# Stop Supabase services (optional - they'll restart on next npm run dev)
npm run db:stop
```

### Need a Fresh Database?
```bash
# ⚠️ WARNING: This will delete all local data!
npm run db:reset

# Re-seed with test data
npm run db:seed
```

---

## Common Tasks

### Run Tests
```bash
# Unit tests
npm test

# E2E tests (requires dev server running)
npm run test:e2e
```

### View Live Database
Open browser to: **http://localhost:54323**

Default credentials:
- **Email**: `admin@example.com`
- **Password**: `your-super-secret-postgres-password`

### Check Service Status
```bash
npm run db:status
```

### Generate TypeScript Types
After modifying database schema:
```bash
npm run db:types
```

This auto-generates TypeScript interfaces for all your database tables in `app/types/supabase-generated.ts`.

---

## Troubleshooting

### "Docker is not running"
**Solution**: Open Docker Desktop and wait for it to start (usually ~30 seconds)

### "Port 54321 already in use"
**Solution**: Either kill the process using port 54321 or change Docker desktop resources:
```bash
# Or reset and use different ports
npm run db:reset
```

### "Database migrations failed"
**Solution**: Check the SQL files in `supabase/migrations/` for syntax errors:
```bash
# Manually check migration status
supabase migration list --local

# Re-apply migrations
supabase db push --local
```

### Lost connection to database
**Solution**: Restart the services:
```bash
npm run db:stop
npm run db:start

# Or completely reset
npm run db:reset
```

### Can't login with test@example.com
**Solution**: Database may need re-seeding:
```bash
npm run db:seed
```

### "Supabase CLI not found" on first run
**Solution**: It installs automatically during `npm run db:init`, but you can manually install:
```bash
npm install -g supabase
```

### Windows PowerShell "execution policy" error
**Solution**: The scripts automatically bypass this, but if needed:
```powershell
Set-ExecutionPolicy -ExecutionPolicy Bypass -Scope Process
```

---

## Switching Between Environments

### Develop Against Local Database (Default)
```bash
npm run dev:local
```

### Develop Against Staging
```bash
npm run dev:staging
```

Requirements:
- Staging credentials configured in `.env.staging`
- Network access to staging Supabase instance

### Develop Against Production
```bash
npm run dev:production
```

⚠️ **WARNING**: Only use this when absolutely necessary!
- Production credentials configured in `.env.production`
- Real data modifications
- All changes are permanent

---

## Complete Command Reference

| Command | What It Does |
|---------|-------------|
| `npm run db:init` | Complete setup from scratch (one-time) |
| `npm run db:start` | Start local Supabase services |
| `npm run db:stop` | Stop local Supabase services |
| `npm run db:status` | Check service status |
| `npm run db:check` | Verify prerequisites (Docker, etc) |
| `npm run db:reset` | ⚠️ Wipe database and re-seed |
| `npm run db:seed` | Populate test data |
| `npm run db:migrate` | Apply pending migrations |
| `npm run db:types` | Generate TypeScript types |
| `npm run dev` | Start app (uses local by default) |
| `npm run dev:local` | Start app with local database |
| `npm run dev:staging` | Start app with staging database |
| `npm run dev:production` | Start app with production database |

---

## Port Mapping (Local Development)

When running locally, Supabase uses these ports:

| Service | Port | URL |
|---------|------|-----|
| REST API | 54321 | http://127.0.0.1:54321 |
| PostgreSQL | 54322 | postgresql://127.0.0.1:54322 |
| Admin UI (Studio) | 54323 | http://localhost:54323 |
| Email Testing (Inbucket) | 54324 | http://localhost:54324 |

These are automatically configured - no setup needed.

---

## Project Structure

```
showrunner/
├── .env.local           # Local database credentials (gitignored)
├── .env.example         # Template for environment files
├── supabase/
│   ├── config.toml      # Supabase local config
│   ├── migrations/      # Database migration files (applied automatically)
│   └── seed.sql         # Test data (applied on reset)
├── sql/                 # Legacy SQL files (reference only)
├── app/
│   ├── config/
│   │   ├── supabase.ts  # Supabase client setup
│   │   └── environment.ts # Environment detection
│   ├── types/
│   │   └── supabase-generated.ts  # Auto-generated TypeScript types
│   └── ...
├── scripts/
│   ├── supabase/        # Database management scripts
│   │   ├── init.sh / init.ps1
│   │   ├── reset.sh / reset.ps1
│   │   ├── seed.sh / seed.ps1
│   │   └── ...
│   └── run-platform-script.js  # Cross-platform script router
└── package.json         # npm scripts pointing to above
```

---

## Authentication in Local Development

### Test User (Pre-Created)
- **Email**: `test@example.com`
- **Password**: `test123456`
- **Roles**: User (can be elevated to admin)

### Creating Additional Test Users
In Supabase Studio (http://localhost:54323):

1. Go to **Authentication** → **Users**
2. Click **Create new user**
3. Email: your-test@example.com
4. Password: secure-password
5. Auto-confirm email: ON (for local testing)

### Admin Access
Some features require admin role. To test admin flow:

1. Create a test user
2. In Supabase Studio, go to **SQL Editor**
3. Run:
```sql
UPDATE public.user_roles 
SET role = 'admin' 
WHERE user_id = (SELECT id FROM auth.users WHERE email = 'test@example.com');
```

4. Log out and log back in

---

## Performance Tips

### Speed Up Initial Setup
- Pre-allocate Docker resources: 4GB+ RAM, 10GB disk
- Use SSD for database storage (reduces first sync time)
- Run `npm run db:init` without other heavy processes

### Faster Tests
```bash
# Run only changed tests
npm test -- --onlyChanged

# Run specific test file
npm test -- performer-management.spec.ts
```

### Database Query Performance
- Add indexes for frequently filtered columns
- Use database views for complex queries
- Check query performance in Supabase Analytics (Studio)

---

## Next Steps

- **Learn Supabase**: https://supabase.com/docs
- **View Database Schema**: Open http://localhost:54323 → Tables
- **Explore Sample Data**: Seed.sql contains example data structure
- **Set Up IDE Extensions**: VS Code Supabase extension for database preview
- **Integrate with CI/CD**: See `specs/003-local-supabase-development/plan.md` for CI integration

---

## Getting Help

1. **Check logs**:
   ```bash
   npm run db:status
   supabase logs --local --tail
   ```

2. **Check Docker**:
   ```bash
   docker ps  # See running containers
   docker logs <container-id>  # See container logs
   ```

3. **Reset everything**:
   ```bash
   npm run db:stop
   supabase stop --no-backup
   npm run db:reset
   ```

4. **Report issues**: Include output from:
   ```bash
   npm run db:status
   npm run db:check
   npm test
   ```

---

**Happy developing! 🚀**
