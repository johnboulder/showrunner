import { test, expect, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.e2e' });

const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || '';

const TEST_EMAIL = process.env.E2E_TEST_EMAIL || 'stocklett@gmail.com';
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD || 'LOTFwb1337';

async function login(page: Page) {
  await page.goto('/login');

  await expect(page.locator('nav').getByRole('button', { name: /^Sign In$/i }))
    .toBeVisible({ timeout: 15000 });

  await page.getByPlaceholder(/enter email/i).fill(TEST_EMAIL);
  await page.getByPlaceholder(/enter password/i).fill(TEST_PASSWORD);
  await page.locator('form').getByRole('button', { name: /sign in/i }).click();

  await page.waitForURL(/\/shows\/producing/, { timeout: 15000 });
}

test.describe('Show Collaboration, Inline Dates, Fuzzy Match & Booking Messages', () => {
  test.describe.configure({ mode: 'serial' });

  const suffix = Date.now();
  const showTitle = `E2E Collab Show ${suffix}`;
  const inlinePerf1 = `E2E Inline One ${suffix}`;
  const inlinePerf2 = `E2E Inline Two ${suffix}`;
  const shortId = String(suffix).slice(-4);
  const fuzzyTarget = `Zebra Finch ${shortId}`;
  const fuzzyTypo = `Zebra Fnch ${shortId}`;
  const editedName = `Zebra Finch Edited ${shortId}`;

  test.afterAll(async () => {
    if (!supabaseUrl || !supabaseKey) return;
    const supabase = createClient(supabaseUrl, supabaseKey);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
      });
      if (authError) return;

      await supabase.from('shows').delete().eq('title', showTitle);
      await supabase
        .from('performer_profiles')
        .delete()
        .in('stage_name', [inlinePerf1, inlinePerf2, fuzzyTarget, fuzzyTypo, editedName]);

      await supabase.auth.signOut();
    } catch {
      // Best-effort cleanup
    }
  });

  test('inline new date + paste, duplicate date, fuzzy match, performer edit/delete, booking template & copy, and share modal', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.setViewportSize({ width: 1280, height: 900 });
    await login(page);

    // Create show
    await page.getByRole('button', { name: /\+ create new show/i }).click();
    await page.getByPlaceholder(/enter show title/i).fill(showTitle);
    await page.getByRole('button', { name: /^create show$/i }).click();
    await expect(page.getByText(showTitle)).toBeVisible({ timeout: 10000 });
    await page.getByText(showTitle).click();
    await page.waitForURL(/\/shows\/[^/]+\/manage/, { timeout: 10000 });

    // 1. Inline New Date in empty state via multi-line paste (first line = date, remaining = performers)
    const emptyDateInput = page.getByLabel('New show date');
    await expect(emptyDateInput).toBeVisible({ timeout: 10000 });
    await emptyDateInput.evaluate(
      (el, text) => {
        const dt = new DataTransfer();
        dt.setData('text/plain', text);
        el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
      },
      `12/20/2026 8:00 PM\n${inlinePerf1}\n${inlinePerf2}`
    );

    await expect(page.getByText('12/20/2026')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(inlinePerf1)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(inlinePerf2)).toBeVisible({ timeout: 10000 });

    // Verify booking count micro-stat (e.g. "0×") is NOT rendered in cells
    await expect(page.locator('.slot-stat-micro').filter({ hasText: '×' })).toHaveCount(0);

    // 2. Duplicate show date -> creates column on the far right and focuses Edit show date input
    await page.getByRole('button', { name: /duplicate show date/i }).first().click();
    const editDateInput = page.getByLabel('Edit show date');
    await expect(editDateInput).toBeVisible({ timeout: 10000 });
    await expect(editDateInput).toBeFocused();
    await editDateInput.fill('12/27/2026 9:00 PM');
    await editDateInput.press('Enter');
    await expect(page.getByText('12/27/2026')).toBeVisible({ timeout: 10000 });

    // 3. Trailing New Date column: type a date directly
    const trailingDateInput = page.getByLabel('New show date');
    await trailingDateInput.fill('01/03/2027');
    await trailingDateInput.press('Enter');
    await expect(page.getByText('1/3/2027')).toBeVisible({ timeout: 10000 });

    // 4. Booking message template in Show Settings & per-date copy booking message button in header
    await page.getByRole('button', { name: /show settings/i }).click();
    await page
      .getByLabel('Booking Message Template')
      .fill('Booked for [Show] on [Date] at [Time]');
    await page.getByRole('button', { name: 'Save Settings' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10000 });

    await expect(page.getByRole('button', { name: `Copy booking message for ${inlinePerf1}` })).toHaveCount(0);
    await page
      .getByRole('button', { name: /copy booking message for/i })
      .first()
      .click();
    const copiedBooking = await page.evaluate(() => navigator.clipboard.readText());
    expect(copiedBooking).toContain(`Booked for ${showTitle} on`);

    // 5. Fuzzy performer matching: add fuzzyTarget, then type fuzzyTypo and confirm existing match
    await page.getByRole('button', { name: /\+ add performer/i }).last().click();
    const typeahead = page.getByPlaceholder('Type performer name...');
    await typeahead.fill(fuzzyTarget);
    await typeahead.press('Enter');
    await expect(page.getByText(fuzzyTarget)).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: /\+ add performer/i }).first().click();
    const typeahead2 = page.getByPlaceholder('Type performer name...');
    await typeahead2.fill(fuzzyTypo);
    await typeahead2.press('Enter');
    await expect(page.getByText('Confirm Performer Match')).toBeVisible({ timeout: 10000 });
    await page.getByRole('dialog').getByRole('button', { name: 'Confirm', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10000 });
    await expect(page.getByText(fuzzyTypo)).toHaveCount(0);

    // 6. Edit & Delete external performer from Roster & Stats drawer
    await page.getByRole('button', { name: /roster & stats/i }).click();
    await expect(page.getByRole('button', { name: `Edit ${fuzzyTarget}` })).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: `Edit ${fuzzyTarget}` }).click();
    await page.getByLabel('Stage Name *').fill(editedName);
    await page.getByRole('button', { name: 'Save Performer' }).click();
    await expect(page.getByText(editedName).first()).toBeVisible({ timeout: 10000 });

    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: `Delete ${editedName}` }).click();
    await expect(page.getByRole('button', { name: `Delete ${editedName}` })).toHaveCount(0, { timeout: 10000 });
    await page.keyboard.press('Escape');

    // 7. Share Show modal opens for creator
    await page.getByRole('button', { name: /share show/i }).click();
    await expect(page.getByRole('dialog').getByText(new RegExp(`Share.*${showTitle}`))).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: 'Done' }).click();

    // Cleanup show via Archive -> Permanent Delete
    const manageUrl = page.url();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: /^archive show$/i }).click();
    await page.waitForURL((url) => url.href !== manageUrl, { timeout: 10000 });

    await page.goto('/shows/producing');
    await page.getByText('Archived Shows').click();
    await expect(page.getByText(showTitle)).toBeVisible({ timeout: 10000 });
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: `Delete ${showTitle}` }).click();
    await expect(page.getByText(showTitle)).toHaveCount(0, { timeout: 10000 });
  });
});
