import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.e2e' });

const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

// Admin client for user creation/cleanup (requires SUPABASE_SERVICE_ROLE_KEY)
const adminClient =
  supabaseUrl && serviceRoleKey
    ? createClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
    : null;

// Test credentials
const PRODUCER_EMAIL = 'producer-test@example.com';
const PRODUCER_PASSWORD = 'producer123456';
const ADMIN_EMAIL = 'admin-test@example.com';
const ADMIN_PASSWORD = 'admin123456';

let producerUserId: string;
let adminUserId: string;

async function ensureTestUser(
  email: string,
  password: string
): Promise<string> {
  // Check if user already exists from a previous run
  if (!adminClient) throw new Error('SUPABASE_SERVICE_ROLE_KEY is required');
  const { data: listing } = await adminClient.auth.admin.listUsers();
  const existing = listing?.users?.find((u) => u.email === email);
  if (existing) return existing.id;

  const { data, error } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw new Error(`Failed to create user ${email}: ${error.message}`);
  return data.user.id;
}

async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.waitForLoadState('networkidle');

  await expect(
    page.locator('nav').getByRole('button', { name: /^Sign In$/i })
  ).toBeVisible({ timeout: 15000 });

  await page.getByPlaceholder(/enter email/i).fill(email);
  await page.getByPlaceholder(/enter password/i).fill(password);
  await page.locator('form').getByRole('button', { name: /sign in/i }).click();

  try {
    await page.waitForURL(/\/(shows|schedule|contacts|profile)/, { timeout: 15000 });
  } catch {
    const errorAlert = await page
      .locator('[role="alert"]')
      .textContent()
      .catch(() => null);
    throw new Error(
      `Login failed for ${email}. URL: ${page.url()}. Error: ${errorAlert || 'None'}`
    );
  }
}

// =========================================================
// Producer-Only Experience
// =========================================================
test.describe('Producer-Only Experience', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(async () => {
    test.skip(!adminClient, 'Requires SUPABASE_SERVICE_ROLE_KEY in .env.e2e');
    // Create or reuse a fresh user — the signup trigger gives them an org +
    // producer-admin membership + producer global role.
    producerUserId = await ensureTestUser(PRODUCER_EMAIL, PRODUCER_PASSWORD);
  });

  // No afterAll cleanup — the user is intentionally left for reuse across runs.

  test('should show plain Shows link pointing to /shows/producing', async ({ page }) => {
    await login(page, PRODUCER_EMAIL, PRODUCER_PASSWORD);

    // Producer-only: no dropdown, just a plain "Shows" nav link
    const showsLink = page.locator('nav').getByRole('link', { name: /^Shows$/i });
    await expect(showsLink).toBeVisible({ timeout: 10000 });

    // The dropdown variant should NOT be present
    await expect(page.locator('#shows-nav-dropdown')).not.toBeVisible();

    // Click and verify navigation target
    await showsLink.click();
    await expect(page).toHaveURL(/\/shows\/producing/);
  });

  test('should show Producer role badge in navbar', async ({ page }) => {
    await login(page, PRODUCER_EMAIL, PRODUCER_PASSWORD);

    const navBadge = page.locator('nav .badge');
    await expect(navBadge.first()).toBeVisible({ timeout: 10000 });
    await expect(navBadge.first()).toHaveText('Producer');
  });

  test('should show correct capabilities on profile', async ({ page }) => {
    await login(page, PRODUCER_EMAIL, PRODUCER_PASSWORD);
    await page.goto('/profile');

    await expect(
      page.getByRole('heading', { name: /user profile/i })
    ).toBeVisible({ timeout: 10000 });

    // Producer-only: has org membership but no performer global role
    await expect(page.getByText(/admin access.*no/i)).toBeVisible();
    await expect(page.getByText(/moderator access.*no/i)).toBeVisible();
    await expect(page.getByText(/producer access.*yes/i)).toBeVisible();
    await expect(page.getByText(/performer access.*no/i)).toBeVisible();
  });

  test('should not see Administration section in user dropdown', async ({ page }) => {
    await login(page, PRODUCER_EMAIL, PRODUCER_PASSWORD);

    // Open user dropdown
    const userDropdown = page.locator('#user-dropdown');
    await expect(userDropdown).toBeVisible({ timeout: 10000 });
    await userDropdown.click();

    // Should NOT see Administration header
    await expect(page.getByText('Administration')).not.toBeVisible();
    // Should NOT see User Management link
    await expect(
      page.locator('.dropdown-menu').getByText('User Management')
    ).not.toBeVisible();
  });

  test('should be denied access to admin users page', async ({ page }) => {
    await login(page, PRODUCER_EMAIL, PRODUCER_PASSWORD);
    await page.goto('/admin/users');

    // Should show "Access Denied" alert
    await expect(page.getByText(/access denied/i)).toBeVisible({ timeout: 10000 });
    await expect(
      page.getByText(/only administrators can access user management/i)
    ).toBeVisible();
  });

  test('should not see User Management nav link', async ({ page }) => {
    await login(page, PRODUCER_EMAIL, PRODUCER_PASSWORD);

    // The top-level "User Management" nav link should not be visible
    const userMgmtLink = page.locator('nav').getByRole('link', { name: /user management/i });
    await expect(userMgmtLink).not.toBeVisible();
  });
});

// =========================================================
// Admin Experience
// =========================================================
test.describe('Admin Experience', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(async () => {
    test.skip(!adminClient, 'Requires SUPABASE_SERVICE_ROLE_KEY in .env.e2e');
    // Create or reuse user — trigger gives them org + producer-admin
    adminUserId = await ensureTestUser(ADMIN_EMAIL, ADMIN_PASSWORD);

    // Ensure admin global role exists (upsert-like: insert only if absent)
    const { data: existingRole } = await adminClient!
      .from('user_roles')
      .select('id')
      .eq('user_id', adminUserId)
      .eq('role', 'admin')
      .maybeSingle();

    if (!existingRole) {
      const { error } = await adminClient!.from('user_roles').insert({
        user_id: adminUserId,
        role: 'admin',
        is_active: true,
      });
      if (error) throw new Error(`Failed to assign admin role: ${error.message}`);
    }
  });

  // No afterAll cleanup — the user is intentionally left for reuse across runs.

  test('should show Admin role badge in navbar', async ({ page }) => {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);

    const navBadge = page.locator('nav .badge');
    await expect(navBadge.first()).toBeVisible({ timeout: 10000 });
    await expect(navBadge.first()).toHaveText('Admin');
  });

  test('should show User Management nav link', async ({ page }) => {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);

    const userMgmtLink = page.locator('nav').getByRole('link', { name: /user management/i });
    await expect(userMgmtLink).toBeVisible({ timeout: 10000 });
  });

  test('should show Administration section in user dropdown', async ({ page }) => {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);

    // Open user dropdown
    const userDropdown = page.locator('#user-dropdown');
    await expect(userDropdown).toBeVisible({ timeout: 10000 });
    await userDropdown.click();

    // Should see Administration header and User Management (dead links removed)
    await expect(page.getByText('Administration')).toBeVisible();
    await expect(
      page.locator('.dropdown-menu').getByText('User Management')
    ).toBeVisible();
    await expect(
      page.locator('.dropdown-menu').getByText('All Shows Management')
    ).toHaveCount(0);
    await expect(
      page.locator('.dropdown-menu').getByText('Performer Management')
    ).toHaveCount(0);
  });

  test('should access admin users page and see user table', async ({ page }) => {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.goto('/admin/users');

    // Should NOT see Access Denied
    await expect(page.getByText(/access denied/i)).not.toBeVisible({ timeout: 5000 });

    // Should see User Management heading
    await expect(
      page.getByRole('heading', { name: /user management/i })
    ).toBeVisible({ timeout: 10000 });

    // Should see a user table
    await expect(page.locator('table')).toBeVisible({ timeout: 10000 });
  });

  test('should show Admin badge and capabilities on profile', async ({ page }) => {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.goto('/profile');

    await expect(
      page.getByRole('heading', { name: /user profile/i })
    ).toBeVisible({ timeout: 10000 });

    // Admin role badge
    const roleBadge = page.locator('.card-body .badge').filter({ hasText: /^Admin$/ });
    await expect(roleBadge).toBeVisible();

    // Capabilities
    await expect(page.getByText(/admin access.*yes/i)).toBeVisible();
    await expect(page.getByText(/moderator access.*no/i)).toBeVisible();
    await expect(page.getByText(/producer access.*yes/i)).toBeVisible();
    // Admin has no performer global role
    await expect(page.getByText(/performer access.*no/i)).toBeVisible();
  });

  test('should show consistent Admin role between navbar and profile', async ({ page }) => {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.goto('/profile');

    await expect(
      page.getByRole('heading', { name: /user profile/i })
    ).toBeVisible({ timeout: 10000 });

    // Navbar badge
    const navBadge = page.locator('nav .badge').first();
    await expect(navBadge).toBeVisible({ timeout: 10000 });
    const navRoleText = await navBadge.textContent();

    // Profile badge
    const profileBadge = page
      .locator('.card-body .badge')
      .filter({ hasText: /^(Admin|Moderator|Producer|Performer)$/ });
    await expect(profileBadge).toBeVisible();
    const profileRoleText = await profileBadge.textContent();

    expect(navRoleText).toBe('Admin');
    expect(profileRoleText).toBe('Admin');
    expect(navRoleText).toBe(profileRoleText);
  });
});
