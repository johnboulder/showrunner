import { test, expect, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.e2e' });

const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const fallbackEmail = process.env.E2E_PRODUCER_EMAIL || process.env.E2E_TEST_EMAIL || '';
const fallbackPassword = process.env.E2E_PRODUCER_PASSWORD || process.env.E2E_TEST_PASSWORD || '';

const adminClient =
  supabaseUrl && serviceRoleKey
    ? createClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
    : null;

async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  await expect(page.locator('nav').getByRole('button', { name: /^Sign In$/i })).toBeVisible({
    timeout: 15000,
  });

  await page.getByPlaceholder(/enter email/i).fill(email);
  await page.getByPlaceholder(/enter password/i).fill(password);
  await page.locator('form').getByRole('button', { name: /sign in/i }).click();

  await page.waitForURL(/\/(shows|schedule|contacts|profile)/, { timeout: 15000 });
}

test.describe('New / Non-Admin User Create Show', () => {
  test.describe.configure({ mode: 'serial' });

  const suffix = Date.now();
  const showTitle = `E2E New User Show ${suffix}`;
  let testEmail = fallbackEmail;
  let testPassword = fallbackPassword;
  let ephemeralUserId: string | null = null;

  test.beforeAll(async () => {
    if (adminClient) {
      testEmail = `e2e-new-user-${suffix}@example.com`;
      testPassword = `E2ePass!${suffix}`;
      const { data, error } = await adminClient.auth.admin.createUser({
        email: testEmail,
        password: testPassword,
        email_confirm: true,
      });
      if (error || !data.user) {
        throw new Error(`Failed to create ephemeral user: ${error?.message || 'unknown error'}`);
      }
      ephemeralUserId = data.user.id;
    }
  });

  test.afterAll(async () => {
    try {
      if (adminClient) {
        await adminClient.from('shows').delete().eq('title', showTitle);
        if (ephemeralUserId) {
          await adminClient.from('organization_members').delete().eq('user_id', ephemeralUserId);
          await adminClient.from('organizations').delete().eq('created_by', ephemeralUserId);
          await adminClient.from('user_roles').delete().eq('user_id', ephemeralUserId);
          await adminClient.auth.admin.deleteUser(ephemeralUserId);
        }
      } else if (supabaseUrl && supabaseAnonKey && testEmail && testPassword) {
        const supabase = createClient(supabaseUrl, supabaseAnonKey);
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: testEmail,
          password: testPassword,
        });
        if (!authError) {
          await supabase.from('shows').delete().eq('title', showTitle);
          await supabase.auth.signOut();
        }
      }
    } catch {
      // Best-effort cleanup
    }
  });

  test('allows a non-admin / newly signed-up user to create a show on /shows/producing', async ({
    page,
  }) => {
    test.skip(
      !testEmail || !testPassword,
      'Requires SUPABASE_SERVICE_ROLE_KEY or E2E_PRODUCER_EMAIL/E2E_TEST_EMAIL in .env.e2e'
    );

    await login(page, testEmail, testPassword);

    await page.goto('/shows/producing');
    await expect(page.getByRole('button', { name: /\+ create new show/i })).toBeVisible({
      timeout: 10000,
    });

    await page.getByRole('button', { name: /\+ create new show/i }).click();
    await page.getByPlaceholder(/enter show title/i).fill(showTitle);
    await page.getByRole('button', { name: /^create show$/i }).click();

    await expect(page.getByText(showTitle)).toBeVisible({ timeout: 10000 });
    await page.getByText(showTitle).click();
    await page.waitForURL(/\/shows\/[^/]+\/manage/, { timeout: 10000 });
    await expect(page.getByText(showTitle)).toBeVisible({ timeout: 10000 });
  });
});
