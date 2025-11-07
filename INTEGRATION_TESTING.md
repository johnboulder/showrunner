# Showrunner Integration Testing Guide

## Overview

This project includes comprehensive integration tests that verify all service functionality against a real Supabase database instance. The tests ensure that:

- Database schema is correctly defined
- CRUD operations work as expected
- Row Level Security (RLS) policies are enforced
- Foreign key constraints are respected
- Complex workflows function end-to-end

## Architecture

### Test Infrastructure

```
┌─────────────────────────────────────────┐
│         Integration Tests               │
│  (Jest + @supabase/supabase-js)        │
└──────────────┬──────────────────────────┘
               │
               │ HTTP (ports 9998, 3003)
               │
┌──────────────▼──────────────────────────┐
│     Docker Compose Services             │
│  ┌────────────┐  ┌────────────┐        │
│  │   GoTrue   │  │  PostgREST │        │
│  │  (Auth)    │  │  (REST API)│        │
│  │  :9998     │  │  :3003     │        │
│  └──────┬─────┘  └──────┬─────┘        │
│         │                │              │
│         │  ┌─────────────▼─────┐       │
│         └─►│  PostgreSQL 15    │       │
│            │  (Database)       │       │
│            │  :5433            │       │
│            └───────────────────┘       │
└─────────────────────────────────────────┘
```

### Test Files

```
app/services/__tests__/
├── INTEGRATION_TESTS.md           # This documentation
├── database.integration.test.ts   # Database connectivity & schema tests
├── showsService.integration.test.ts # Shows service tests
└── (future integration tests...)
```

### Configuration Files

```
.
├── docker-compose.integration.yml  # Docker services for testing
├── jest.integration.config.cjs     # Jest config for integration tests
├── jest.integration.setup.ts       # Test setup and teardown
├── init.sql                        # Database schema initialization
└── scripts/
    ├── run-integration-tests.ps1   # Windows test runner
    └── run-integration-tests.sh    # Linux/Mac test runner
```

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Ensure Docker is Running

Make sure Docker Desktop (Windows/Mac) or Docker Engine (Linux) is running.

### 3. Run Integration Tests

**Windows:**
```powershell
npm run test:integration
```

**Linux/Mac:**
```bash
npm run test:integration
```

This command will:
1. ✅ Start fresh Docker containers with PostgreSQL, GoTrue, and PostgREST
2. ✅ Wait for all services to be healthy
3. ✅ Initialize the database schema from `init.sql`
4. ✅ Run all integration tests
5. ✅ Clean up and stop all containers

## Available Commands

### Automated (Recommended)

```bash
# Full test suite with automatic setup/cleanup
npm run test:integration
```

### Manual Control

```bash
# Start test environment
npm run test:integration:start

# Run tests (environment must be running)
npm run test:integration:run

# Watch mode for development
npm run test:integration:watch

# Stop test environment
npm run test:integration:stop
```

## Test Coverage

### Database Connection Tests (`database.integration.test.ts`)

#### Basic Connectivity
- ✅ Database connection
- ✅ User authentication
- ✅ User configuration CRUD

#### Schema Verification
- ✅ All required tables exist
- ✅ Foreign key constraints work
- ✅ Proper indexes for performance

#### Data Types and Constraints
- ✅ JSONB data handling
- ✅ NOT NULL constraints
- ✅ CHECK constraints
- ✅ UNIQUE constraints

#### Timestamp Management
- ✅ Automatic created_at timestamps
- ✅ Automatic updated_at timestamps

### Shows Service Tests (`showsService.integration.test.ts`)

#### Show CRUD Operations
- ✅ Create shows
- ✅ Retrieve all user's shows
- ✅ Update shows
- ✅ Delete shows
- ✅ Filter by status

#### Show Instance CRUD Operations
- ✅ Create show instances
- ✅ Retrieve instances for a show
- ✅ Update instances
- ✅ Delete instances
- ✅ Cascade delete when parent show deleted

#### Performer CRUD Operations
- ✅ Create performers
- ✅ Retrieve performers
- ✅ Update performers
- ✅ Delete performers

#### Performer Assignment Operations
- ✅ Assign performers to show instances
- ✅ Retrieve all assignments for an instance
- ✅ Update assignments (status, duration, notes)
- ✅ Reorder performers
- ✅ Prevent duplicate assignments
- ✅ Cascade delete when instance deleted

#### Row Level Security (RLS) Tests
- ✅ Users can only see their own shows
- ✅ Users cannot update others' shows
- ✅ Users cannot delete others' shows

#### Complex Workflow Tests
- ✅ Complete show setup workflow
- ✅ Multi-week show scheduling
- ✅ Performer lineup management

## Database Schema

The tests verify the following database structure:

### Tables

1. **auth.users** - Authentication (Supabase managed)
2. **shows** - Show definitions
3. **show_instances** - Specific show dates/times
4. **performers** - Performer profiles
5. **show_instance_performers** - Performer assignments
6. **user_configurations** - User settings

### Key Features

- **Row Level Security (RLS)**: Enabled on all tables
- **Foreign Keys**: Cascade deletes maintain referential integrity
- **Indexes**: Optimized for common queries
- **Check Constraints**: Validate enum-like fields
- **JSONB Support**: Flexible data storage

## Environment Details

### Docker Services

#### PostgreSQL (test-db)
- **Image**: postgres:15-alpine
- **Port**: 5433 (mapped from 5432)
- **Database**: showrunner_test
- **User**: postgres
- **Password**: test-password-123
- **Initialization**: Runs `init.sql` on first start

#### GoTrue (test-auth)
- **Image**: supabase/gotrue:v2.99.0
- **Port**: 9998 (mapped from 9999)
- **Features**:
  - Email/password authentication
  - Auto-confirms emails (no email sending required)
  - JWT token generation
  - Session management

#### PostgREST (test-rest)
- **Image**: postgrest/postgrest:v11.2.0
- **Port**: 3003 (mapped from 3000)
- **Features**:
  - RESTful API for PostgreSQL
  - Automatic query generation
  - RLS policy enforcement
  - JWT authentication

### Environment Variables

```javascript
VITE_SUPABASE_URL=http://localhost:3003
VITE_SUPABASE_ANON_KEY=test-jwt-secret-with-at-least-32-characters-long
```

## Test Isolation

Each test maintains isolation through:

1. **Unique Test User**: Created in `beforeAll` hook
2. **Data Cleanup**: `afterEach` hook removes all test data
3. **Serial Execution**: `maxWorkers: 1` prevents race conditions
4. **Fresh Database**: Each test run can optionally reset the database

### Cleanup Order

Data is deleted in reverse order of foreign key dependencies:

```
1. show_instance_performers
2. show_instances  
3. shows
4. performers
5. user_configurations
```

## Debugging

### View Logs

```bash
# All services
docker-compose -f docker-compose.integration.yml logs

# Specific service
docker-compose -f docker-compose.integration.yml logs test-db
docker-compose -f docker-compose.integration.yml logs test-auth
docker-compose -f docker-compose.integration.yml logs test-rest
```

### Check Service Status

```bash
# View all containers
docker-compose -f docker-compose.integration.yml ps

# Health checks
curl http://localhost:3003/          # PostgREST
curl http://localhost:9998/health    # GoTrue
```

### Connect to Database

```bash
# Using docker exec
docker exec -it showrunner_test_db psql -U postgres -d showrunner_test

# Using psql (if installed locally)
psql -h localhost -p 5433 -U postgres -d showrunner_test
```

### Inspect Database

```sql
-- List all tables
\dt public.*

-- Show table structure
\d shows
\d show_instances
\d performers
\d show_instance_performers

-- View RLS policies
\d+ shows

-- Check data
SELECT * FROM shows;
SELECT * FROM show_instances;
SELECT * FROM performers;
```

## Common Issues

### "Services failed to start"

**Problem**: Docker services don't start within timeout

**Solutions**:
- Ensure Docker is running
- Check port availability (5433, 9998, 3003)
- Increase timeout in setup script
- Check Docker logs for errors

### "Test user not initialized"

**Problem**: Authentication setup failed

**Solutions**:
- Check GoTrue service is running
- Verify GoTrue health endpoint
- Check GoTrue logs for errors
- Ensure JWT secret is correct

### "Connection refused"

**Problem**: Can't connect to services

**Solutions**:
- Verify services are running: `docker-compose ps`
- Check service logs
- Ensure ports aren't blocked by firewall
- Try restarting Docker

### Port Already in Use

**Problem**: Ports 5433, 9998, or 3003 already in use

**Solutions**:
```bash
# Find process using port (Windows)
netstat -ano | findstr :5433

# Find process using port (Linux/Mac)
lsof -i :5433

# Stop existing containers
docker-compose -f docker-compose.integration.yml down
```

### Tests Fail Intermittently

**Problem**: Tests pass sometimes, fail other times

**Solutions**:
- Ensure `maxWorkers: 1` in Jest config (serial execution)
- Check cleanup is working properly
- Add longer timeouts if needed
- Verify no data is persisting between tests

## Performance

### Expected Timings

- **Service Startup**: 10-20 seconds
- **Test Execution**: 10-30 seconds
- **Total Runtime**: ~30-50 seconds

### Optimization Tips

1. **Keep containers running** for development:
   ```bash
   npm run test:integration:start
   npm run test:integration:watch  # Re-runs on changes
   ```

2. **Run specific test files**:
   ```bash
   npm run test:integration:run -- showsService.integration.test.ts
   ```

3. **Skip cleanup** during development (add to setup):
   ```javascript
   // Comment out afterEach cleanup for faster iteration
   // afterEach(async () => { ... })
   ```

## CI/CD Integration

### GitHub Actions Example

```yaml
name: Integration Tests

on: [push, pull_request]

jobs:
  integration-tests:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Start Docker services
        run: docker-compose -f docker-compose.integration.yml up -d
      
      - name: Wait for services
        run: |
          timeout 60 bash -c 'until curl -s http://localhost:3003/ > /dev/null; do sleep 1; done'
          timeout 60 bash -c 'until curl -s http://localhost:9998/health > /dev/null; do sleep 1; done'
      
      - name: Run integration tests
        run: npm run test:integration:run
      
      - name: Stop Docker services
        run: docker-compose -f docker-compose.integration.yml down -v
        if: always()
```

## Best Practices

### Writing Integration Tests

1. **Use descriptive test names**
   ```javascript
   it('should prevent duplicate performer assignments to same show instance', ...)
   ```

2. **Test both success and failure cases**
   ```javascript
   it('should create a performer', ...)
   it('should fail to create performer with invalid status', ...)
   ```

3. **Test complex workflows**
   ```javascript
   it('should handle complete show creation workflow', ...)
   ```

4. **Verify side effects**
   ```javascript
   it('should cascade delete instances when show is deleted', ...)
   ```

5. **Test RLS policies**
   ```javascript
   it('should not allow users to see other users shows', ...)
   ```

### Test Organization

- Group related tests with `describe` blocks
- Use `beforeEach` for common setup
- Clean up in `afterEach` to ensure isolation
- Use meaningful variable names
- Add comments for complex test scenarios

## Future Enhancements

### Planned Test Coverage

- [ ] Calendar service integration tests
- [ ] Contact service integration tests  
- [ ] Role service integration tests
- [ ] Performer profile service integration tests
- [ ] File upload/storage tests
- [ ] Email notification tests

### Infrastructure Improvements

- [ ] Parallel test execution (with database isolation)
- [ ] Performance benchmarks
- [ ] Load testing
- [ ] Migration testing
- [ ] Backup/restore testing
- [ ] Replication testing

## Support

For issues or questions:

1. Check the [Common Issues](#common-issues) section
2. Review service logs
3. Verify Docker is running properly
4. Check the integration test documentation
5. Review the test setup in `jest.integration.setup.ts`

## Summary

The integration test suite provides comprehensive coverage of all database operations, ensuring:

- ✅ Real database functionality
- ✅ RLS policy enforcement  
- ✅ Data integrity
- ✅ Complex workflow validation
- ✅ Automated setup/teardown
- ✅ Isolated test execution
- ✅ Fast feedback loop

Run the tests regularly to catch regressions early and ensure your application works correctly with the actual database.
