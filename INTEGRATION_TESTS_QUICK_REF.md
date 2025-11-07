# Integration Tests - Quick Reference

## Run Tests (Recommended)

```bash
# Windows
npm run test:integration

# Linux/Mac (first time - make executable)
chmod +x ./scripts/run-integration-tests.sh
npm run test:integration
```

## Manual Control

```bash
# Start services
npm run test:integration:start

# Run tests (keep services running)
npm run test:integration:run

# Watch mode (auto-rerun on changes)
npm run test:integration:watch

# Stop services
npm run test:integration:stop
```

## Debugging

```bash
# View all logs
docker-compose -f docker-compose.integration.yml logs

# View specific service
docker-compose -f docker-compose.integration.yml logs test-db
docker-compose -f docker-compose.integration.yml logs test-auth
docker-compose -f docker-compose.integration.yml logs test-rest

# Check container status
docker-compose -f docker-compose.integration.yml ps

# Connect to database
docker exec -it showrunner_test_db psql -U postgres -d showrunner_test
```

## Service URLs

- **PostgreSQL**: `localhost:5433`
- **GoTrue (Auth)**: `http://localhost:9998`
- **PostgREST (API)**: `http://localhost:3003`

## Test Coverage

- ✅ Shows CRUD
- ✅ Show Instances CRUD
- ✅ Performers CRUD
- ✅ Performer Assignments
- ✅ Row Level Security
- ✅ Complex Workflows
- ✅ Database Constraints
- ✅ Foreign Keys
- ✅ Timestamps

## Files

- `docker-compose.integration.yml` - Docker services
- `jest.integration.config.cjs` - Jest config
- `jest.integration.setup.ts` - Test setup
- `app/services/__tests__/*.integration.test.ts` - Test files

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Services won't start | Check Docker is running |
| Port in use | `docker-compose -f docker-compose.integration.yml down -v` |
| Connection refused | Wait 10-20s for services to start |
| Tests fail intermittently | Ensure `maxWorkers: 1` in config |

## Expected Performance

- Service startup: 10-20 seconds
- Test execution: 10-30 seconds
- Total runtime: ~30-50 seconds

## Documentation

- `INTEGRATION_TESTING.md` - Full guide
- `INTEGRATION_TESTING_SETUP.md` - Setup summary
- `app/services/__tests__/INTEGRATION_TESTS.md` - Test details
