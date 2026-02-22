# End-to-End Tests with Playwright

This directory contains Playwright end-to-end tests for the Showrunner application.

## Setup

### 1. Install Dependencies

Playwright is already installed as a dev dependency. If you need to install browsers:

```bash
npx playwright install chromium
```

### 2. Configure Test Environment

Create a `.env.e2e` file with your test credentials:

```bash
cp .env.e2e.example .env.e2e
```

Then edit `.env.e2e` with valid test credentials:

```env
E2E_TEST_EMAIL=your-test-user@example.com
E2E_TEST_PASSWORD=your-test-password
PLAYWRIGHT_BASE_URL=http://localhost:5173
```

### 3. Set Up Test User

For local testing with Supabase:

1. Start your local Supabase instance:
   ```bash
   npm run supabase:start
   ```

2. Create a test user via Supabase Studio at http://localhost:3002
   - Or use the application's sign-up page at http://localhost:5173/login

For production/staging testing, ensure you have a valid test user account.

## Running Tests

### Against Local Development Server

The tests will automatically start the dev server if `PLAYWRIGHT_BASE_URL` is not set:

```bash
# Run all E2E tests
npm run test:e2e

# Run with UI mode (recommended for development)
npm run test:e2e:ui

# Run in headed mode (see the browser)
npm run test:e2e:headed

# Debug a specific test
npm run test:e2e:debug
```

### Against a Running Application

If you already have the application running (or want to test against production):

```bash
# Set the base URL
export PLAYWRIGHT_BASE_URL=http://localhost:5173
# or for production
export PLAYWRIGHT_BASE_URL=https://your-app.com

# Run tests
npm run test:e2e
```

### Run Specific Tests

```bash
# Run only performer management tests
npx playwright test performer-management

# Run a specific test
npx playwright test performer-management -g "should add a new performer"
```

## Test Structure

### `performer-management.spec.ts`

Tests the complete performer management workflow:
- ✅ Adding new performers to show instances
- ✅ Saving performers to the database
- ✅ Verifying persistence after page reload
- ✅ Editing performer names
- ✅ Deleting performers
- ✅ Linking to existing performer profiles by name
- ✅ Handling empty/invalid inputs

## Debugging

### View Test Report

After tests run, view the HTML report:

```bash
npx playwright show-report
```

### Debug Mode

Run tests in debug mode to step through them:

```bash
npm run test:e2e:debug
```

### Screenshots and Videos

Failed tests automatically capture:
- Screenshots (saved to `test-results/`)
- Videos (saved to `test-results/`)
- Traces (view with `npx playwright show-trace`)

## CI/CD Integration

The tests are configured to work in CI environments:

```yaml
# Example GitHub Actions workflow
- name: Install Playwright
  run: npx playwright install --with-deps chromium

- name: Run E2E tests
  run: npm run test:e2e
  env:
    E2E_TEST_EMAIL: ${{ secrets.E2E_TEST_EMAIL }}
    E2E_TEST_PASSWORD: ${{ secrets.E2E_TEST_PASSWORD }}
    PLAYWRIGHT_BASE_URL: ${{ secrets.STAGING_URL }}
```

## Best Practices

1. **Isolation**: Each test should be independent and not rely on state from other tests
2. **Cleanup**: Tests create unique data (timestamped names) to avoid conflicts
3. **Wait Strategies**: Use Playwright's auto-waiting features instead of arbitrary timeouts
4. **Selectors**: Prefer data-testid attributes for stable selectors
5. **Authentication**: Tests handle login in `beforeEach` hooks

## Troubleshooting

### "Cannot find test@example.com"

Create a test user account in your test environment.

### Tests timeout

- Ensure the application is running and accessible
- Check that Supabase is running for local tests
- Increase timeout in `playwright.config.ts` if needed

### Database state issues

For local testing, reset the database:

```bash
npm run supabase:reset
```

Then recreate your test user.
