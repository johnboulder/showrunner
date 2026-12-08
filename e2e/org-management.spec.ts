import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.e2e' });

const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || '';
const supabase = createClient(supabaseUrl, supabaseKey);

const TEST_EMAIL = process.env.E2E_TEST_EMAIL || 'test@example.com';
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD || 'test123456';
const ORIGINAL_ORG_NAME = "test's Organization";

async function getTestOrgId(): Promise<string> {
  const { error: authError } = await supabase.auth.signInWithPassword({
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
  });
  if (authError) throw new Error(`Auth failed: ${authError.message}`);

  const { data } = await supabase
    .from('organizations')
    .select('id')
    .eq('name', ORIGINAL_ORG_NAME)
    .single();

  await supabase.auth.signOut();
  if (!data) throw new Error('Test org not found');
  return data.id;
}

async function login(page: Page) {
  await page.goto('/login');
  await page.waitForLoadState('networkidle');

  await expect(page.locator('nav').getByRole('button', { name: /^Sign In$/i }))
    .toBeVisible({ timeout: 15000 });

  await page.getByPlaceholder(/enter email/i).fill(TEST_EMAIL);
  await page.getByPlaceholder(/enter password/i).fill(TEST_PASSWORD);
  await page.locator('form').getByRole('button', { name: /sign in/i }).click();

  try {
    await page.waitForURL(/\/(shows|schedule|contacts|profile)/, { timeout: 15000 });
  } catch {
    const errorAlert = await page.locator('[role="alert"]').textContent().catch(() => null);
    throw new Error(`Login failed. URL: ${page.url()}. Error: ${errorAlert || 'None'}`);
  }
}

test.describe('Organization Management', () => {
  test.describe.configure({ mode: 'serial' });

  let testOrgId: string;

  test.beforeAll(async () => {
    testOrgId = await getTestOrgId();
  });

  test.afterAll(async () => {
    // Restore the org name in case a test changed it
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
      });
      if (authError) {
        console.warn('Cleanup auth error:', authError.message);
        return;
      }

      await supabase
        .from('organizations')
        .update({ name: ORIGINAL_ORG_NAME, description: 'Default organization' })
        .eq('id', testOrgId);

      await supabase.auth.signOut();
    } catch (err) {
      console.warn('Cleanup failed:', err instanceof Error ? err.message : String(err));
    }
  });

  test('should display org settings page with current values', async ({ page }) => {
    await login(page);
    await page.goto(`/org/${testOrgId}/settings`);

    await expect(page.getByRole('heading', { name: /organization settings/i }))
      .toBeVisible({ timeout: 10000 });

    // Name field should have the current org name
    const nameInput = page.locator('input').first();
    await expect(nameInput).toHaveValue(ORIGINAL_ORG_NAME, { timeout: 5000 });

    // Archive button should be visible
    await expect(page.getByRole('button', { name: /archive organization/i }))
      .toBeVisible();
  });

  test('should update org name and description', async ({ page }) => {
    await login(page);
    await page.goto(`/org/${testOrgId}/settings`);

    await expect(page.getByRole('heading', { name: /organization settings/i }))
      .toBeVisible({ timeout: 10000 });

    // Update name
    const updatedName = `E2E Test Org Updated ${Date.now()}`;
    const nameInput = page.locator('input').first();
    await nameInput.clear();
    await nameInput.fill(updatedName);

    // Update description
    const descInput = page.locator('input').nth(1);
    await descInput.clear();
    await descInput.fill('Updated via E2E test');

    // Save
    await page.getByRole('button', { name: /save/i }).click();

    // Reload and verify persistence
    await page.reload();
    await expect(page.getByRole('heading', { name: /organization settings/i }))
      .toBeVisible({ timeout: 10000 });

    await expect(nameInput).toHaveValue(updatedName, { timeout: 5000 });
    await expect(descInput).toHaveValue('Updated via E2E test');

    // Restore original name for subsequent tests
    await nameInput.clear();
    await nameInput.fill(ORIGINAL_ORG_NAME);
    await descInput.clear();
    await page.getByRole('button', { name: /save/i }).click();
  });

  test('should show archive confirmation dialog', async ({ page }) => {
    await login(page);
    await page.goto(`/org/${testOrgId}/settings`);

    await expect(page.getByRole('heading', { name: /organization settings/i }))
      .toBeVisible({ timeout: 10000 });

    // Click archive button
    await page.getByRole('button', { name: /archive organization/i }).click();

    // Confirmation should appear
    await expect(page.getByText(/are you sure/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /confirm archive/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /cancel/i })).toBeVisible();

    // Cancel should dismiss confirmation
    await page.getByRole('button', { name: /cancel/i }).click();
    await expect(page.getByText(/are you sure/i)).not.toBeVisible();

    // Archive button should be back
    await expect(page.getByRole('button', { name: /archive organization/i }))
      .toBeVisible();
  });

  test('should display org members page with current user', async ({ page }) => {
    await login(page);
    await page.goto(`/org/${testOrgId}/members`);

    await expect(page.getByRole('heading', { name: /organization members/i }))
      .toBeVisible({ timeout: 10000 });

    // Should have a table with member data
    await expect(page.locator('table')).toBeVisible();

    // The test user's email should be visible
    await expect(page.getByText(TEST_EMAIL)).toBeVisible();

    // The role select should show producer-admin for producer-admin viewer
    await expect(page.locator('select').first()).toHaveValue('producer-admin');
  });

  test('should show org name in navbar org switcher', async ({ page }) => {
    await login(page);

    // With a single org, the switcher shows a plain text span
    await expect(page.locator('.navbar-text').filter({ hasText: ORIGINAL_ORG_NAME }))
      .toBeVisible({ timeout: 10000 });
  });

  test('should show role badge in navbar', async ({ page }) => {
    await login(page);

    // The test user has 'performer' as their global role, so the navbar badge
    // should display "Performer"
    const navBadge = page.locator('nav .badge');
    await expect(navBadge.first()).toBeVisible({ timeout: 10000 });
    await expect(navBadge.first()).toHaveText('Performer');
  });

  test('should display correct role on profile page', async ({ page }) => {
    await login(page);
    await page.goto('/profile');

    await expect(page.getByRole('heading', { name: /user profile/i }))
      .toBeVisible({ timeout: 10000 });

    // Profile should show the user's email in the card body
    await expect(page.locator('.card-body').getByText(TEST_EMAIL)).toBeVisible();

    // The profile role badge should show "Performer" (the global role)
    const roleBadge = page.locator('.card-body .badge').filter({ hasText: /^Performer$/ });
    await expect(roleBadge).toBeVisible();
  });

  test('should display correct role capabilities on profile page', async ({ page }) => {
    await login(page);
    await page.goto('/profile');

    await expect(page.getByRole('heading', { name: /user profile/i }))
      .toBeVisible({ timeout: 10000 });

    // The test user has performer global role + producer-admin org membership
    // So: Admin=No, Moderator=No, Producer=Yes, Performer=Yes
    await expect(page.getByText(/admin access.*no/i)).toBeVisible();
    await expect(page.getByText(/moderator access.*no/i)).toBeVisible();
    await expect(page.getByText(/producer access.*yes/i)).toBeVisible();
    await expect(page.getByText(/performer access.*yes/i)).toBeVisible();
  });

  test('should show consistent role between navbar and profile', async ({ page }) => {
    await login(page);
    await page.goto('/profile');

    await expect(page.getByRole('heading', { name: /user profile/i }))
      .toBeVisible({ timeout: 10000 });

    // Get role text from navbar badge
    const navBadge = page.locator('nav .badge').first();
    await expect(navBadge).toBeVisible({ timeout: 10000 });
    const navRoleText = await navBadge.textContent();

    // Get role text from profile badge (next to "Current Role:")
    const profileBadge = page.locator('.card-body .badge').filter({ hasText: /^(Admin|Moderator|Producer|Performer)$/ });
    await expect(profileBadge).toBeVisible();
    const profileRoleText = await profileBadge.textContent();

    // They should match
    expect(navRoleText).toBe(profileRoleText);
  });

  test('should allow producer-admin to invite a member and revoke the invitation', async ({ page }) => {
    await login(page);
    await page.goto(`/org/${testOrgId}/members`);

    await expect(page.getByRole('heading', { name: /organization members/i })).toBeVisible({ timeout: 10000 });

    const inviteEmail = `e2e-invite-${Date.now()}@example.com`;
    await page.getByPlaceholder('Invite by email...').fill(inviteEmail);
    await page.getByRole('button', { name: 'Send Invite' }).click();

    await expect(page.locator('input[readonly]')).toHaveValue(/\/invite\//, { timeout: 10000 });
    const invRow = page.locator('tbody tr', { hasText: inviteEmail });
    await expect(invRow).toBeVisible({ timeout: 10000 });

    await invRow.getByRole('button', { name: 'Revoke' }).click();
    await expect(invRow).toHaveCount(0, { timeout: 10000 });
  });
});
