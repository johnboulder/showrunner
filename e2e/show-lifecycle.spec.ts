import { test, expect, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.e2e' });

const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || '';

const TEST_EMAIL = process.env.E2E_TEST_EMAIL || 'test@example.com';
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD || 'test123456';

async function login(page: Page) {
  await page.goto('/login');

  await expect(page.locator('nav').getByRole('button', { name: /^Sign In$/i }))
    .toBeVisible({ timeout: 15000 });

  await page.getByPlaceholder(/enter email/i).fill(TEST_EMAIL);
  await page.getByPlaceholder(/enter password/i).fill(TEST_PASSWORD);
  await page.locator('form').getByRole('button', { name: /sign in/i }).click();

  await page.waitForURL(/\/(shows|schedule|contacts|profile)/, { timeout: 15000 });
}

test.describe('Show Full Lifecycle (Create -> Manage -> Delete)', () => {
  test.describe.configure({ mode: 'serial' });

  const suffix = Date.now();
  const mainShowTitle = `E2E Lifecycle Show ${suffix}`;
  const cardDeleteShowTitle = `E2E Card Delete Show ${suffix}`;
  const performerOne = `E2E Performer One ${suffix}`;
  const performerTwo = `E2E Performer Two ${suffix}`;
  const backupOne = `E2E Backup One ${suffix}`;

  test.afterAll(async () => {
    if (!supabaseUrl || !supabaseKey) return;
    const supabase = createClient(supabaseUrl, supabaseKey);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
      });
      if (authError) return;

      await supabase
        .from('shows')
        .delete()
        .or(`title.eq.${mainShowTitle},title.eq.${cardDeleteShowTitle}`);

      await supabase
        .from('performer_profiles')
        .delete()
        .in('stage_name', [performerOne, performerTwo, backupOne]);

      await supabase.auth.signOut();
    } catch {
      // Best-effort cleanup
    }
  });

  test('should create show, add dates, manage performers & backups, and delete show from manage toolbar', async ({ page }) => {
    await page.setViewportSize({ width: 1015, height: 900 });
    await login(page);

    // 1. Create a new show on /shows/producing
    await page.goto('/shows/producing');
    await expect(page.getByRole('button', { name: /\+ create new show/i })).toBeVisible({ timeout: 10000 });

    // Verify navbar does not overflow horizontally at 1015px
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);

    await page.getByRole('button', { name: /\+ create new show/i }).click();
    await page.getByPlaceholder(/enter show title/i).fill(mainShowTitle);
    await page.getByRole('button', { name: /^create show$/i }).click();

    await expect(page.getByText(mainShowTitle)).toBeVisible({ timeout: 10000 });
    await page.getByText(mainShowTitle).click();
    await page.waitForURL(/\/shows\/[^/]+\/manage/, { timeout: 10000 });

    // 2. Add two show dates using accessible labels
    await page.getByRole('button', { name: /add first show date/i }).click();
    await page.getByLabel(/show date/i).fill('2026-12-20');
    await page.getByLabel(/show time/i).fill('20:00');
    await page.getByRole('button', { name: /^add date$/i }).click();
    await expect(page.getByText('12/20/2026')).toBeVisible({ timeout: 10000 });

    await page.getByTestId('create-instance-button').click();
    await page.getByTestId('date-input').fill('2026-12-27');
    await page.getByTestId('time-input').fill('21:00');
    await page.getByTestId('notes-input').fill('Second E2E date');
    await page.getByTestId('submit-instance-button').click();
    await expect(page.getByText('12/27/2026')).toBeVisible({ timeout: 10000 });

    // 3. Add multiple performers inline on the first date
    await page.getByRole('button', { name: /\+ add performer/i }).first().click();
    const combobox = page.getByPlaceholder('Type performer name...');
    await combobox.fill(performerOne);
    await combobox.press('Enter');
    await expect(page.getByText(performerOne)).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: /\+ add performer/i }).first().click();
    const combobox2 = page.getByPlaceholder('Type performer name...');
    await combobox2.fill(performerTwo);
    await combobox2.press('Enter');
    await expect(page.getByText(performerTwo)).toBeVisible({ timeout: 10000 });

    // 4. Add a backup performer and verify the portal dropdown is visible (not clipped)
    await page.getByRole('button', { name: /\+ add backup/i }).first().click();
    const listbox = page.getByRole('listbox');
    await expect(listbox).toBeVisible({ timeout: 5000 });
    const box = await listbox.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y + box!.height).toBeLessThanOrEqual(900);

    const backupCombobox = page.getByPlaceholder('Add backup performer...');
    await backupCombobox.fill(backupOne);
    await backupCombobox.press('Enter');
    await expect(page.getByText(backupOne)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Saved')).toBeVisible({ timeout: 10000 });

    // 5. Promote backup, log confirmation contact, cycle status, toggle dropped, and edit stage time
    await page.getByRole('button', { name: new RegExp(`Promote ${backupOne}`, 'i') }).click();
    await expect(page.getByRole('button', { name: new RegExp(`Promote ${backupOne}`, 'i') })).toHaveCount(0);

    await page.getByRole('button', { name: /log confirmation sent/i }).first().click();
    await expect(page.getByRole('button', { name: /contacted via email/i }).first()).toBeVisible({ timeout: 10000 });

    // 6. Open Roster & Stats drawer
    await page.getByRole('button', { name: /roster & stats/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog').getByText(performerOne)).toBeVisible();
    await page.keyboard.press('Escape');

    // 7. Delete the second show date
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: /delete show date 12\/27\/2026/i }).click();
    await expect(page.getByText('12/27/2026')).toHaveCount(0, { timeout: 10000 });

    // 8. Reload to confirm persistence
    await page.reload();
    await expect(page.getByText(performerOne)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(backupOne)).toBeVisible();

    // 9. Archive the show from the Manage Show toolbar, then permanently delete from Archived Shows
    const manageUrl = page.url();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: /^archive show$/i }).click();
    await page.waitForURL((url) => url.href !== manageUrl, { timeout: 10000 });

    await page.goto('/shows/producing');
    await expect(page.getByText(mainShowTitle)).toHaveCount(0, { timeout: 10000 });
    await page.getByText('Archived Shows').click();
    await expect(page.getByText(mainShowTitle)).toBeVisible({ timeout: 10000 });
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: `Delete ${mainShowTitle}` }).click();
    await expect(page.getByText(mainShowTitle)).toHaveCount(0, { timeout: 10000 });
  });

  test('should create a show, archive it from My Shows card, and delete permanently from Archived Shows', async ({ page }) => {
    await login(page);
    await page.goto('/shows/producing');

    await page.getByRole('button', { name: /\+ create new show/i }).click();
    await page.getByPlaceholder(/enter show title/i).fill(cardDeleteShowTitle);
    await page.getByRole('button', { name: /^create show$/i }).click();
    await expect(page.getByText(cardDeleteShowTitle)).toBeVisible({ timeout: 10000 });

    // Dismissing confirmation keeps the show and does not navigate
    page.once('dialog', (dialog) => dialog.dismiss());
    await page.getByRole('button', { name: `Archive ${cardDeleteShowTitle}` }).click();
    await expect(page).toHaveURL(/\/shows\/producing/);
    await expect(page.getByText(cardDeleteShowTitle)).toBeVisible();

    // Accepting confirmation archives the show
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: `Archive ${cardDeleteShowTitle}` }).click();
    await expect(page.getByText(cardDeleteShowTitle)).toHaveCount(0, { timeout: 10000 });

    // Switch to Archived Shows and permanently delete
    await page.getByText('Archived Shows').click();
    await expect(page.getByText(cardDeleteShowTitle)).toBeVisible({ timeout: 10000 });
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: `Delete ${cardDeleteShowTitle}` }).click();
    await expect(page.getByText(cardDeleteShowTitle)).toHaveCount(0, { timeout: 10000 });

    await page.reload();
    await page.getByText('Archived Shows').click();
    await expect(page.getByText(cardDeleteShowTitle)).toHaveCount(0, { timeout: 10000 });
  });
});
