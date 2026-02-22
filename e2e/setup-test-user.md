# E2E Test Setup & Cleanup

## Test User Setup

The E2E tests require a test user to be created in your Supabase instance.

**Required Credentials:**
- Email: `test@example.com`
- Password: `test123456`

### Creating the Test User

**Option 1: Via UI (Recommended)**
1. Start your development server: `npm run dev`
2. Navigate to http://localhost:5173/login
3. Toggle to "Create Account" mode
4. Enter the email and password above
5. Submit the form to create the account

**Option 2: Via Supabase Dashboard**
1. Open your Supabase project dashboard
2. Go to Authentication > Users
3. Click "Add User"
4. Enter the email and password above
5. Confirm user creation

## Automatic Test Cleanup

The E2E tests now include automatic cleanup functionality that:
- Deletes all shows created during the test run
- Cleans up any old E2E test shows from previous failed test runs
- Uses Supabase authentication to safely remove test data
- Prevents database accumulation of test records

### Cleanup Configuration

Cleanup requires proper Supabase credentials in `.env.e2e`. Copy your credentials from `.env.local`:

```dotenv
VITE_SUPABASE_URL=your-supabase-url
VITE_SUPABASE_ANON_KEY=your-anon-key
```

If cleanup fails (e.g., Supabase is unavailable), the tests will:
- Log a warning message
- Continue normally
- Clean up old shows on the next successful test run

## Running the Tests

Run all E2E tests:
```bash
npm run test:e2e
```

Run a specific test:
```bash
npm run test:e2e -- --grep "test name pattern"
```

Run tests with single worker (better for debugging):
```bash
npm run test:e2e -- --workers=1
```

## Customizing Test Credentials

To use different credentials, update `.env.e2e`:

```dotenv
E2E_TEST_EMAIL=your-test@example.com
E2E_TEST_PASSWORD=your-password
```

## Known Issues

The E2E tests have identified that performer save functionality needs investigation - performers display correctly after save but don't persist to the database after page reload.
