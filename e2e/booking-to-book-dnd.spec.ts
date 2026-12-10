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
  await page.waitForLoadState('networkidle');

  // Ensure the user's own organization is selected if multiple orgs are visible (e.g. for admin users)
  const emailPrefix = TEST_EMAIL.split('@')[0];
  const orgSwitcher = page.locator('#org-switcher');
  if (await orgSwitcher.isVisible().catch(() => false)) {
    const currentText = await orgSwitcher.textContent();
    if (currentText && !currentText.includes(emailPrefix)) {
      await orgSwitcher.click();
      const matchingOrg = orgSwitcher.locator('..').locator('.dropdown-menu').getByText(emailPrefix, { exact: false });
      if ((await matchingOrg.count()) > 0) {
        await matchingOrg.first().click();
      } else {
        await orgSwitcher.click();
      }
    }
  }
}

test.describe('Booking Templates, Call Time/Address Settings, To Book Drawer & Cross-Column DnD', () => {
  test.describe.configure({ mode: 'serial' });

  const suffix = Date.now();
  const showTitle = `E2E Booking DnD ${suffix}`;
  const perfA = `E2E DnD Alpha ${suffix}`;
  const perfB = `Zebra ToBook ${suffix}`;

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
        .in('stage_name', [perfA, perfB]);

      await supabase.auth.signOut();
    } catch {
      // Best-effort cleanup
    }
  });

  test('persists address & call time, copies per-date messages, and supports To Book & cross-column DnD', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    page.on('pageerror', (err) => console.log('PAGEERROR:', err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.log('CONSOLE ERROR:', msg.text());
    });
    await page.setViewportSize({ width: 1280, height: 900 });
    await login(page);

    // Create show
    await page.getByRole('button', { name: /\+ create new show/i }).click();
    await page.getByPlaceholder(/enter show title/i).fill(showTitle);
    await page.getByRole('button', { name: /^create show$/i }).click();
    await expect(page.getByText(showTitle)).toBeVisible({ timeout: 10000 });
    await page.getByText(showTitle).click();
    await page.waitForURL(/\/shows\/[^/]+\/manage/, { timeout: 10000 });

    // Create two show dates (12/20/2026 8:00 PM with perfA, and 12/27/2026 8:00 PM)
    const emptyDateInput = page.getByLabel('New show date');
    await expect(emptyDateInput).toBeVisible({ timeout: 10000 });
    await emptyDateInput.evaluate(
      (el, text) => {
        const dt = new DataTransfer();
        dt.setData('text/plain', text);
        el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
      },
      `12/20/2026 8:00 PM\n${perfA}`
    );

    await expect(page.getByText('12/20/2026')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(perfA)).toBeVisible({ timeout: 10000 });

    const trailingDateInput = page.getByLabel('New show date');
    await trailingDateInput.fill('12/27/2026 8:00 PM');
    await trailingDateInput.press('Enter');
    await expect(page.getByText('12/27/2026')).toBeVisible({ timeout: 10000 });

    // Verify no per-cell booking copy button exists
    await expect(page.getByRole('button', { name: `Copy booking message for ${perfA}` })).toHaveCount(0);

    // Open Show Settings -> verify defaults, set address and call time offset
    await page.getByRole('button', { name: /show settings/i }).click();
    await expect(page.getByLabel('Call Time (minutes before show)')).toHaveValue('15');
    await expect(page.getByLabel('Booking Message Template')).toHaveValue(
      'Hey! Are you interested in doing [Show] on [Date] at [Time]?'
    );
    await expect(page.getByLabel('Group Chat Message Template')).toHaveValue(
      'Thanks for agreeing to do [Show]!\n\nWhen: [Date], [Time]\nWhere: [Address]\n\nCall time is [CallTime]!'
    );

    await page.getByLabel('Venue / Address').fill('123 Comedy Club');
    await page.getByLabel('Call Time (minutes before show)').fill('30');
    await page.getByRole('button', { name: 'Save Settings' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10000 });

    // Copy booking message & group chat message from first date header
    await page.getByRole('button', { name: /copy booking message for/i }).first().click();
    const bookingText = await page.evaluate(() => navigator.clipboard.readText());
    expect(bookingText).toContain(`Hey! Are you interested in doing ${showTitle} on`);
    expect(bookingText).toMatch(/8:00\s*PM/i);

    await page.getByRole('button', { name: /copy group chat message for/i }).first().click();
    const groupText = await page.evaluate(() => navigator.clipboard.readText());
    expect(groupText).toContain(`Thanks for agreeing to do ${showTitle}!`);
    expect(groupText).toContain('Where: 123 Comedy Club');
    expect(groupText).toMatch(/Call time is 7:30\s*PM!/i);

    // Open To Book drawer, add perfB, and drag onto second date column
    await page.getByRole('button', { name: /to book \(0\)/i }).click();
    await expect(page.getByTestId('to-book-drawer')).toBeVisible();

    const toBookInput = page.getByPlaceholder('Add performer to book...');
    await toBookInput.click();
    await toBookInput.fill(perfB);
    const newOption = page.getByRole('option', { name: new RegExp(perfB) });
    await expect(newOption).toBeVisible({ timeout: 5000 });
    await newOption.click();
    await expect(page.getByTestId('to-book-drawer').getByText(perfB)).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('button', { name: /to book \(1\)/i })).toBeVisible();

    // Drag perfB from To Book drawer onto second column (12/27/2026) row 0
    const toBookCard = page.getByTestId('to-book-drawer').locator('.to-book-card').first();
    const col2Row0 = page.getByTestId('schedule-slot-row-0').getByTestId('lineup-slot-cell-0').nth(1);
    await toBookCard.dragTo(col2Row0);

    await expect(col2Row0).toContainText(perfB, { timeout: 10000 });
    await expect(page.getByRole('button', { name: /to book \(0\)/i })).toBeVisible({ timeout: 10000 });

    // Collapse To Book drawer and drag perfA from column 1 to column 2 row 1
    await page.getByRole('button', { name: 'Collapse To Book drawer' }).click();
    await expect(page.getByTestId('to-book-drawer')).toHaveCount(0);

    const col1Row0 = page.getByTestId('schedule-slot-row-0').getByTestId('lineup-slot-cell-0').nth(0);
    const col2Row1 = page.getByTestId('schedule-slot-row-1').getByTestId('lineup-slot-cell-1').nth(1);
    await col1Row0.dragTo(col2Row1);

    await expect(col2Row1).toContainText(perfA, { timeout: 10000 });
    await expect(page.getByText('Saved')).toBeVisible({ timeout: 10000 });

    // Reload page and verify persistence of settings, To Book removal, and cross-column move
    await page.reload();
    const reloadedCol2Row0 = page.getByTestId('schedule-slot-row-0').getByTestId('lineup-slot-cell-0').nth(1);
    await expect(reloadedCol2Row0).toContainText(perfB, { timeout: 10000 });
    const reloadedCol2Row1 = page.getByTestId('schedule-slot-row-1').getByTestId('lineup-slot-cell-1').nth(1);
    await expect(reloadedCol2Row1).toContainText(perfA, { timeout: 10000 });
  });

  test('persists To Book list reordering across reload', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await login(page);

    await page.getByText(showTitle).click();
    await page.waitForURL(/\/shows\/[^/]+\/manage/, { timeout: 10000 });

    await page.getByRole('button', { name: /to book \(0\)/i }).click();
    await expect(page.getByTestId('to-book-drawer')).toBeVisible();

    // Add perfA then perfB to To Book drawer
    const toBookInput = page.getByPlaceholder('Add performer to book...');
    await toBookInput.click();
    await toBookInput.fill(perfA);
    await page.getByRole('option', { name: new RegExp(perfA) }).click();
    await expect(page.getByTestId('to-book-drawer').getByText(perfA)).toBeVisible({ timeout: 10000 });

    await toBookInput.click();
    await toBookInput.fill(perfB);
    await page.getByRole('option', { name: new RegExp(perfB) }).click();
    await expect(page.getByTestId('to-book-drawer').getByText(perfB)).toBeVisible({ timeout: 10000 });

    // Wait for both optimistic adds to persist with real UUIDs before reordering
    await expect(
      page.getByTestId('to-book-drawer').locator('.to-book-card:not([data-testid*="temp-"])')
    ).toHaveCount(2, { timeout: 10000 });

    // Verify no up/down arrow buttons exist
    await expect(page.getByTestId('to-book-drawer').getByRole('button', { name: /^Move /i })).toHaveCount(0);

    const cards = page.getByTestId('to-book-drawer').locator('.to-book-card');
    const card1Box = await cards.nth(1).boundingBox();
    expect(card1Box).not.toBeNull();

    // Verify between-row drop indicator class appears during dragover on bottom half of card 1
    await page.evaluate(() => {
      const cardList = document.querySelectorAll('[data-testid="to-book-drawer"] .to-book-card');
      if (cardList.length < 2) return;
      cardList[0].dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: new DataTransfer() }));
    });
    await page.evaluate(
      ({ clientX, clientY }) => {
        const cardList = document.querySelectorAll('[data-testid="to-book-drawer"] .to-book-card');
        if (cardList.length < 2) return;
        cardList[1].dispatchEvent(
          new DragEvent('dragover', { bubbles: true, cancelable: true, clientX, clientY, dataTransfer: new DataTransfer() })
        );
      },
      { clientX: card1Box!.x + card1Box!.width / 2, clientY: card1Box!.y + card1Box!.height * 0.8 }
    );
    await expect(cards.nth(1)).toHaveClass(/to-book-card-drop-after/);
    await cards.nth(0).dispatchEvent('dragend');

    // Close typeahead menu if open so it does not intercept pointer events during drag
    await page.keyboard.press('Escape');

    // Drag perfA (index 0) onto bottom half of perfB (index 1) and wait for PATCH
    const patchDownPromise = page.waitForResponse(
      (res) => res.url().includes('show_to_book_performers') && res.request().method() === 'PATCH' && res.ok()
    );
    await cards.nth(0).dragTo(cards.nth(1), {
      targetPosition: { x: card1Box!.width / 2, y: card1Box!.height * 0.8 },
    });
    await patchDownPromise;

    await expect(cards.nth(0)).toContainText(perfB);
    await expect(cards.nth(1)).toContainText(perfA);

    // Reload and verify persisted order
    await page.reload();
    await page.getByRole('button', { name: /to book \(2\)/i }).click();
    const cardsAfterReload = page.getByTestId('to-book-drawer').locator('.to-book-card');
    await expect(cardsAfterReload.nth(0)).toContainText(perfB, { timeout: 10000 });
    await expect(cardsAfterReload.nth(1)).toContainText(perfA, { timeout: 10000 });

    // Drag perfA (index 1) upward onto top half of perfB (index 0) and verify consistent placement
    await page.keyboard.press('Escape');
    const card0Box = await cardsAfterReload.nth(0).boundingBox();
    expect(card0Box).not.toBeNull();
    const patchUpPromise = page.waitForResponse(
      (res) => res.url().includes('show_to_book_performers') && res.request().method() === 'PATCH' && res.ok()
    );
    await cardsAfterReload.nth(1).dragTo(cardsAfterReload.nth(0), {
      targetPosition: { x: card0Box!.width / 2, y: card0Box!.height * 0.2 },
    });
    await patchUpPromise;

    await expect(cardsAfterReload.nth(0)).toContainText(perfA);
    await expect(cardsAfterReload.nth(1)).toContainText(perfB);
  });
});
