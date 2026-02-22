# Playwright E2E Testing Setup Complete! 🎭

## What's Been Installed

✅ **@playwright/test** - Playwright testing framework  
✅ **dotenv** - Environment variable management  
✅ **Chromium browser** - Installed and ready for testing  

## Configuration Files Created

1. **`playwright.config.ts`** - Main Playwright configuration
   - Configured to run against local dev server (http://localhost:5173) by default
   - Can be overridden with `PLAYWRIGHT_BASE_URL` environment variable
   - Auto-starts dev server if not already running
   - Captures screenshots and videos on failure

2. **`e2e/performer-management.spec.ts`** - Comprehensive E2E test suite
   - Tests adding performers to show instances
   - Tests saving to database and verifying persistence
   - Tests editing and deleting performers
   - Tests linking to existing performer profiles
   - Tests error handling for empty entries

3. **`.env.e2e`** - Environment variables for E2E tests
   - Test user credentials
   - Base URL configuration

4. **`e2e/README.md`** - Comprehensive documentation

## Running the Tests

### Prerequisites

Before running E2E tests, you need a test user account:

**Option 1: Local Supabase** (Recommended for testing)
```bash
# Start local Supabase
npm run supabase:start

# Visit http://localhost:3002 (Supabase Studio)
# Or create user via the app at http://localhost:5173/login
```

**Option 2: Use Production/Staging**
Update `.env.e2e` with valid production credentials

### Running Tests

```bash
# Run all E2E tests (recommended for first run)
npm run test:e2e:headed

# Run in UI mode (best for development/debugging)
npm run test:e2e:ui

# Run headless (for CI/local verification)
npm run test:e2e

# Debug a specific test
npm run test:e2e:debug
```

## Test Coverage

The `performer-management.spec.ts` test validates the COMPLETE workflow:

| Test | What It Validates |
|------|-------------------|
| **Add Performer** | Creates new performer, saves to DB, persists after reload |
| **Multiple Performers** | Adds multiple performers in one save operation |
| **Existing Performer** | Links to existing performer profile by name |
| **Delete Performer** | Removes performer and verifies deletion persists |
| **Empty Entries** | Handles saving without creating empty records |
| **Edit Name** | Updates performer name (creates new profile link) |

## Test Data Strategy

Tests use **timestamped data** to avoid conflicts:
- Show titles: `E2E Test Show 1708560000000`
- Performers: `Test Performer 1708560000000`

This ensures:
- ✅ Tests can run multiple times without cleanup
- ✅ Tests don't interfere with each other
- ✅ Easy to identify test data vs real data

## Next Steps

### 1. Create a Test User

For local testing with Supabase:
```bash
npm run supabase:start
# Then create a user at http://localhost:5173/login
# Use credentials: test@example.com / test123456
```

### 2. Run Your First Test

```bash
npm run test:e2e:headed
```

Watch the browser automatically:
1. Log in
2. Create a show
3. Add performers
4. Save to database
5. Verify persistence

### 3. View Results

After tests complete:
```bash
# View HTML report
npx playwright show-report

# View screenshots/videos in test-results/ folder
```

## Troubleshooting

### "Login failed"
- Ensure test user exists: `test@example.com` / `test123456`
- Or update `.env.e2e` with your credentials

### "Application not reachable"
- Ensure dev server is running: `npm run dev`
- Or Playwright will auto-start it (takes ~30s first time)

### "Database errors"
- Reset local Supabase: `npm run supabase:reset`
- Recreate test user

## CI/CD Integration

The tests are ready for CI/CD:

```yaml
# Example: GitHub Actions
- name: Install Playwright Browsers
  run: npx playwright install --with-deps chromium

- name: Run E2E Tests
  run: npm run test:e2e
  env:
    E2E_TEST_EMAIL: ${{ secrets.E2E_TEST_EMAIL }}
    E2E_TEST_PASSWORD: ${{ secrets.E2E_TEST_PASSWORD }}
    PLAYWRIGHT_BASE_URL: https://staging.yourapp.com
```

## Key Improvements Over Jest/RTL

1. **Real Browser** - Tests run in actual Chromium
2. **Real Network** - Tests hit real database, not mocks
3. **Real User Flow** - Clicks, types, navigates like a real user
4. **Visual Feedback** - Screenshots, videos, traces
5. **Live Environment** - Can test against production/staging

## Available Commands

```bash
npm run test:e2e          # Run all tests headless
npm run test:e2e:ui       # Run with Playwright UI (best for dev)
npm run test:e2e:headed   # Run with visible browser
npm run test:e2e:debug    # Debug mode with breakpoints
```

---

**You're all set!** 🚀

Run `npm run test:e2e:ui` to see your tests in action!
