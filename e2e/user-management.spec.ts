import { test, expect, type Page } from '@playwright/test';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.e2e' });

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@example.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'admin123456';
const TEST_EMAIL = process.env.E2E_TEST_EMAIL || 'test@example.com';

async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.waitForLoadState('networkidle');

  await expect(page.locator('nav').getByRole('button', { name: /^Sign In$/i }))
    .toBeVisible({ timeout: 15000 });

  await page.getByPlaceholder(/enter email/i).fill(email);
  await page.getByPlaceholder(/enter password/i).fill(password);
  await page.locator('form').getByRole('button', { name: /sign in/i }).click();

  await page.waitForURL(/\/(shows|schedule|contacts|profile|admin)/, { timeout: 15000 });
}

test.describe('Admin User Management', () => {
  test.describe.configure({ mode: 'serial' });

  test('should load real users, filter/search, view audit trail on row click, and change & revert role', async ({ page }) => {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.goto('/admin/users');

    await expect(page.getByRole('heading', { name: /user management/i })).toBeVisible({ timeout: 10000 });
    await expect(page.locator('table')).toBeVisible({ timeout: 10000 });

    // Real admin user should be loaded, with no error alert
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.locator('table').getByText(ADMIN_EMAIL)).toBeVisible({ timeout: 10000 });

    // Role filter should include Producer
    const roleFilter = page.locator('select').first();
    await expect(roleFilter.locator('option', { hasText: 'Producer' })).toHaveCount(1);

    await roleFilter.selectOption('admin');
    await expect(page.locator('table').getByText(ADMIN_EMAIL)).toBeVisible();
    await roleFilter.selectOption('all');

    // Search by email
    const searchInput = page.getByPlaceholder(/search users by email or id/i);
    await searchInput.fill(TEST_EMAIL);
    await expect(page.locator('table').getByText(TEST_EMAIL)).toBeVisible();
    await searchInput.clear();

    // Refresh button reloads cleanly without error
    await page.getByRole('button', { name: /^refresh$/i }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);

    // Clicking a user row switches to Audit Trail tab
    const targetRow = page.locator('tbody tr', { hasText: TEST_EMAIL });
    await targetRow.click();
    await expect(page.getByRole('tab', { name: /audit trail/i })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText(/role change audit trail/i)).toBeVisible();

    // Switch back to Users tab and change & revert role for TEST_EMAIL
    await page.getByRole('tab', { name: /users/i }).click();
    await targetRow.getByRole('button', { name: /change role/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();

    const modalSelect = page.getByRole('dialog').locator('select');
    await expect(modalSelect.locator('option', { hasText: 'Producer' })).toHaveCount(1);

    await modalSelect.selectOption('producer');
    await page.getByRole('dialog').getByRole('button', { name: /^assign role$/i }).click();
    await expect(page.getByText(new RegExp(`Successfully assigned producer role to ${TEST_EMAIL}`, 'i'))).toBeVisible({ timeout: 10000 });
    await expect(targetRow.getByText('PRODUCER')).toBeVisible();

    await targetRow.getByRole('button', { name: /change role/i }).click();
    await page.getByRole('dialog').locator('select').selectOption('moderator');
    await page.getByRole('dialog').getByRole('button', { name: /^assign role$/i }).click();
    await expect(page.getByText(new RegExp(`Successfully assigned moderator role to ${TEST_EMAIL}`, 'i'))).toBeVisible({ timeout: 10000 });
    await expect(targetRow.getByText('MODERATOR')).toBeVisible();

    // Revert back to performer
    await targetRow.getByRole('button', { name: /change role/i }).click();
    await page.getByRole('dialog').locator('select').selectOption('performer');
    await page.getByRole('dialog').getByRole('button', { name: /^assign role$/i }).click();
    await expect(page.getByText(new RegExp(`Successfully assigned performer role to ${TEST_EMAIL}`, 'i'))).toBeVisible({ timeout: 10000 });
    await expect(targetRow.getByText('PERFORMER')).toBeVisible();

    // Reload to verify persistence
    await page.reload();
    await expect(page.locator('tbody tr', { hasText: TEST_EMAIL }).getByText('PERFORMER')).toBeVisible({ timeout: 10000 });
  });
});
