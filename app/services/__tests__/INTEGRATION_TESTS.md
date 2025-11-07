# Integration Tests

This directory contains integration tests that verify the functionality of all service classes against a real Supabase instance running in Docker.

## Overview

The integration tests:
- Spin up a fresh PostgreSQL database with Supabase services (GoTrue, PostgREST)
- Run tests against real database instances
- Test all CRUD operations for shows, show instances, performers, and assignments
- Verify Row Level Security (RLS) policies
- Test complex workflows end-to-end
- Clean up after each test to ensure isolation

## Prerequisites

- Docker and Docker Compose installed and running
- Node.js and npm installed
- All project dependencies installed (`npm install`)

## Running Integration Tests

### Quick Start (Recommended)

Run the full integration test suite with automatic setup and cleanup:

**Windows (PowerShell):**
```powershell
npm run test:integration
```

**Linux/Mac (Bash):**
```bash
chmod +x ./scripts/run-integration-tests.sh
./scripts/run-integration-tests.sh
```

This will:
1. Start the test database and Supabase services in Docker
2. Wait for services to be ready
3. Run all integration tests
4. Clean up and stop all containers

### Manual Control

If you need more control over the test environment:

**Start the test environment:**
```bash
npm run test:integration:start
```

**Run tests against running environment:**
```bash
npm run test:integration:run
```

**Watch mode (re-run on changes):**
```bash
npm run test:integration:watch
```

**Stop the test environment:**
```bash
npm run test:integration:stop
```

## Test Structure

### Test Files

- `showsService.integration.test.ts` - Tests for show management service
  - Show CRUD operations
  - Show instance CRUD operations
  - Performer CRUD operations
  - Performer assignment operations
  - RLS policy verification
  - Complex workflow tests

### Test Setup

- `jest.integration.config.cjs` - Jest configuration for integration tests
- `jest.integration.setup.ts` - Setup file that:
  - Creates a real Supabase client
  - Waits for services to be ready
  - Creates a test user for authentication
  - Cleans up test data after each test

### Docker Services

The `docker-compose.integration.yml` file defines:

- **test-db** (PostgreSQL 15): Fresh database initialized with `init.sql`
  - Port: 5433
  - Database: `showrunner_test`
  - User: `postgres`
  - Password: `test-password-123`

- **test-auth** (GoTrue): Authentication service
  - Port: 9998
  - Auto-confirms emails for testing
  - JWT secret: `test-jwt-secret-with-at-least-32-characters-long`

- **test-rest** (PostgREST): REST API
  - Port: 3003
  - Provides REST endpoints for database access

## What's Tested

### Show Management
- ✅ Create, read, update, delete shows
- ✅ Filter shows by status
- ✅ User isolation (RLS policies)

### Show Instances
- ✅ Create, read, update, delete show instances
- ✅ Link instances to shows
- ✅ Cascade delete when parent show is deleted
- ✅ Date-based ordering

### Performers
- ✅ Create, read, update, delete performers
- ✅ Contact information management
- ✅ Status tracking

### Performer Assignments
- ✅ Assign performers to show instances
- ✅ Performance order management
- ✅ Set duration and role tracking
- ✅ Status changes (invited, confirmed, declined)
- ✅ Prevent duplicate assignments
- ✅ Cascade delete when instance is deleted
- ✅ Reorder performers

### Row Level Security
- ✅ Users can only see their own shows
- ✅ Users cannot update other users' shows
- ✅ Users cannot delete other users' shows
- ✅ Users can only manage performers in their shows

### Complex Workflows
- ✅ Complete show setup: create show → instances → performers → assignments
- ✅ Multi-week show scheduling
- ✅ Bulk performer assignments

## Debugging Failed Tests

### View Container Logs

```bash
docker-compose -f docker-compose.integration.yml logs
```

### View Specific Service Logs

```bash
docker-compose -f docker-compose.integration.yml logs test-db
docker-compose -f docker-compose.integration.yml logs test-auth
docker-compose -f docker-compose.integration.yml logs test-rest
```

### Connect to Test Database

```bash
docker exec -it showrunner_test_db psql -U postgres -d showrunner_test
```

### Check Service Health

**PostgREST:**
```bash
curl http://localhost:3003/
```

**GoTrue:**
```bash
curl http://localhost:9998/health
```

## Environment Variables

The integration tests use these environment variables (set in `jest.integration.setup.ts`):

- `VITE_SUPABASE_URL`: `http://localhost:3003`
- `VITE_SUPABASE_ANON_KEY`: `test-jwt-secret-with-at-least-32-characters-long`

## Test Isolation

Each test:
1. Runs with a consistent test user (created in `beforeAll`)
2. Has its data cleaned up after execution (in `afterEach`)
3. Runs serially to avoid database conflicts (`maxWorkers: 1`)

## Continuous Integration

To run integration tests in CI/CD:

```yaml
# Example GitHub Actions workflow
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

## Troubleshooting

### "Services failed to start within timeout period"

- Ensure Docker is running
- Check if ports 5433, 9998, and 3003 are available
- Try increasing the timeout in the setup script
- Check Docker logs for errors

### "Test user not initialized"

- Services may not be fully ready when tests start
- The setup script waits up to 60 seconds for services
- Check if GoTrue is running properly

### "Connection refused" errors

- Ensure all Docker services are running
- Check service health with `docker-compose ps`
- Verify network connectivity between containers

### RLS policy failures

- Ensure you're authenticated before running tests
- Check that the test user was created successfully
- Verify RLS policies in `init.sql` match test expectations

## Performance Considerations

- Integration tests are slower than unit tests (typically 10-30 seconds total)
- Database cleanup runs after each test to ensure isolation
- Tests run serially (`--runInBand`) to prevent race conditions
- Consider running integration tests separately from unit tests in CI/CD

## Future Enhancements

Potential additions to the integration test suite:

- [ ] Calendar service integration tests
- [ ] Contact service integration tests
- [ ] Role service integration tests with permission checks
- [ ] Performer profile service integration tests
- [ ] Transaction rollback tests
- [ ] Concurrent access tests
- [ ] Performance benchmarks
- [ ] Migration testing
