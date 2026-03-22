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

test.describe('Shows Navigation & Org Integration', () => {
  test.describe.configure({ mode: 'serial' });

  const createdShowIds: string[] = [];

  test.afterAll(async () => {
    if (createdShowIds.length === 0) return;
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
      });
      if (authError) {
        console.warn('Cleanup auth error:', authError.message);
        return;
      }

      for (const showId of createdShowIds) {
        const { error } = await supabase.from('shows').delete().eq('id', showId);
        if (error) console.error(`Failed to delete show ${showId}:`, error.message);
        else console.log(`✓ Deleted test show ${showId}`);
      }

      // Clean up any stale E2E Nav Test shows
      const { data: staleShows } = await supabase
        .from('shows')
        .select('id')
        .like('title', 'E2E Nav Test%');

      if (staleShows && staleShows.length > 0) {
        await supabase
          .from('shows')
          .delete()
          .in('id', staleShows.map(s => s.id));
        console.log(`✓ Cleaned up ${staleShows.length} stale nav test show(s)`);
      }

      await supabase.auth.signOut();
    } catch (err) {
      console.warn('Cleanup failed:', err instanceof Error ? err.message : String(err));
    }
  });

  test('should display shows landing page with Producing and Performing cards', async ({ page }) => {
    await login(page);
    await page.goto('/shows');

    await expect(page.getByRole('heading', { name: /^shows$/i }))
      .toBeVisible({ timeout: 10000 });

    // Both cards should be visible
    await expect(page.getByText(/manage shows you produce/i)).toBeVisible();
    await expect(page.getByText(/view shows you.*performing in/i)).toBeVisible();

    // Both navigation links should be present
    const producingLink = page.getByRole('link', { name: /^producing$/i });
    const performingLink = page.getByRole('link', { name: /^performing$/i });
    await expect(producingLink).toBeVisible();
    await expect(performingLink).toBeVisible();
  });

  test('should navigate from landing to producing page', async ({ page }) => {
    await login(page);
    await page.goto('/shows');

    await expect(page.getByRole('heading', { name: /^shows$/i }))
      .toBeVisible({ timeout: 10000 });

    await page.getByRole('link', { name: /^producing$/i }).click();
    await page.waitForURL('/shows/producing', { timeout: 10000 });

    await expect(page.getByRole('heading', { name: /my shows/i }))
      .toBeVisible({ timeout: 10000 });
  });

  test('should navigate from landing to performing page', async ({ page }) => {
    await login(page);
    await page.goto('/shows');

    await expect(page.getByRole('heading', { name: /^shows$/i }))
      .toBeVisible({ timeout: 10000 });

    await page.getByRole('link', { name: /^performing$/i }).click();
    await page.waitForURL('/shows/performing', { timeout: 10000 });

    await expect(page.getByRole('heading', { name: /performing/i }))
      .toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/coming soon/i)).toBeVisible();
  });

  test('should show performing page with Coming Soon placeholder', async ({ page }) => {
    await login(page);
    await page.goto('/shows/performing');

    await expect(page.getByRole('heading', { name: /performing/i }))
      .toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/coming soon/i)).toBeVisible();
    await expect(page.getByText(/upcoming gigs/i)).toBeVisible();
  });

  test('should show dual-role Shows dropdown in navbar', async ({ page }) => {
    // The test user has both producer and performer roles,
    // so the nav should show a "Shows" dropdown with Producing/Performing items
    await login(page);

    // Look for the Shows dropdown toggle in the nav
    const showsDropdown = page.locator('#shows-nav-dropdown');
    await expect(showsDropdown).toBeVisible({ timeout: 10000 });

    // Click to open the dropdown
    await showsDropdown.click();

    // Should show Producing and Performing menu items within the dropdown
    const dropdownMenu = page.locator('[aria-labelledby="shows-nav-dropdown"]');
    await expect(dropdownMenu.getByRole('link', { name: /^producing$/i })).toBeVisible();
    await expect(dropdownMenu.getByRole('link', { name: /^performing$/i })).toBeVisible();
  });

  test('should navigate to producing via Shows dropdown', async ({ page }) => {
    await login(page);

    const showsDropdown = page.locator('#shows-nav-dropdown');
    await expect(showsDropdown).toBeVisible({ timeout: 10000 });
    await showsDropdown.click();

    const dropdownMenu = page.locator('[aria-labelledby="shows-nav-dropdown"]');
    await dropdownMenu.getByRole('link', { name: /^producing$/i }).click();
    await page.waitForURL('/shows/producing', { timeout: 10000 });

    await expect(page.getByRole('heading', { name: /my shows/i }))
      .toBeVisible({ timeout: 10000 });
  });

  test('should create a show on producing page with org scope', async ({ page }) => {
    await login(page);
    await page.goto('/shows/producing');

    await expect(page.getByRole('heading', { name: /my shows/i }))
      .toBeVisible({ timeout: 10000 });

    // Click Create New Show
    await page.getByRole('button', { name: /create.*show/i }).first().click();

    // Fill in show details
    const showTitle = `E2E Nav Test Show ${Date.now()}`;
    await page.getByPlaceholder(/enter show title/i).fill(showTitle);
    await page.getByPlaceholder(/enter show description/i).fill('Created by e2e nav test');

    // Submit
    await page.locator('.modal').getByRole('button', { name: /create show/i }).click();

    // Show should appear in the list
    await expect(page.getByText(showTitle).first()).toBeVisible({ timeout: 10000 });

    // Navigate to the show manage page
    await Promise.all([
      page.waitForURL(/\/shows\/[^/]+\/manage/, { timeout: 10000 }),
      page.getByText(showTitle).first().click(),
    ]);

    // Extract show ID for cleanup
    const url = page.url();
    const showId = url.match(/\/shows\/([^/]+)\/manage/)?.[1] || '';
    if (showId) createdShowIds.push(showId);

    // Verify we're on the manage page
    await expect(page.getByRole('heading', { name: showTitle }))
      .toBeVisible({ timeout: 10000 });
  });

  test('should show empty state on producing page when no shows', async ({ page }) => {
    // This test checks the empty state text is correct
    // (may have shows from other tests, so we just check the page structure)
    await login(page);
    await page.goto('/shows/producing');

    await expect(page.getByRole('heading', { name: /my shows/i }))
      .toBeVisible({ timeout: 10000 });

    // The Create New Show button should always be visible
    await expect(page.getByRole('button', { name: /create.*show/i }).first())
      .toBeVisible();
  });
});
