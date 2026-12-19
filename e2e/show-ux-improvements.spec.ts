import { test, expect, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.e2e' });

const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || '';

const TEST_EMAIL = process.env.E2E_TEST_EMAIL || 'test@example.com';
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD || 'test123456';

async function getMemberOrgId(): Promise<string | null> {
  if (!supabaseUrl || !supabaseKey) return null;
  const supabase = createClient(supabaseUrl, supabaseKey);
  try {
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    });
    if (authError || !authData.user) return null;
    const { data: members } = await supabase
      .from('organization_members')
      .select('org_id')
      .eq('user_id', authData.user.id)
      .limit(1);
    await supabase.auth.signOut();
    return members?.[0]?.org_id ?? null;
  } catch {
    return null;
  }
}

async function login(page: Page) {
  const memberOrgId = await getMemberOrgId();
  if (memberOrgId) {
    await page.addInitScript((orgId) => {
      window.localStorage.setItem('showrunner_active_org', orgId);
    }, memberOrgId);
  }

  await page.goto('/login');

  await expect(page.locator('nav').getByRole('button', { name: /^Sign In$/i }))
    .toBeVisible({ timeout: 15000 });

  await page.getByPlaceholder(/enter email/i).fill(TEST_EMAIL);
  await page.getByPlaceholder(/enter password/i).fill(TEST_PASSWORD);
  await page.locator('form').getByRole('button', { name: /sign in/i }).click();

  await page.waitForURL(/\/shows\/producing/, { timeout: 15000 });
}

test.describe('Show UX Improvements Regression Suite', () => {
  test.describe.configure({ mode: 'serial' });

  const suffix = Date.now();
  const shortTag = String(suffix).slice(-4);
  const showTitle = `E2E UX Show ${suffix}`;
  const pastePerf1 = `Zelda Kestrel ${shortTag}`;
  const pastePerf2 = `Bramwell Finch ${shortTag}`;
  const pastePerf3 = `Nadia Vesper ${shortTag}`;
  const manualPerf = `Orson Halcyon ${shortTag}`;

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
        .in('stage_name', [pastePerf1, pastePerf2, pastePerf3, manualPerf]);

      await supabase.auth.signOut();
    } catch {
      // Best-effort cleanup
    }
  });

  test('multi-line paste, show settings, ticket links, content-fit column width, and archive/restore', async ({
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

    // Add show date with ticket link
    await page.getByRole('button', { name: /add first show date/i }).click();
    await page.getByTestId('date-input').fill('2026-12-20');
    await page.getByLabel(/show time/i).fill('20:00');
    await page.getByTestId('ticket-url-input').fill('https://tickets.example.com/e2e');
    await page.getByRole('button', { name: /^add date$/i }).click();
    await expect(page.getByText('12/20/2026')).toBeVisible({ timeout: 10000 });

    // Verify column width wraps content (170px-280px) instead of filling 1280px
    const headerBox = await page.locator('.schedule-sheet-table thead th').nth(1).boundingBox();
    expect(headerBox).not.toBeNull();
    expect(headerBox!.width).toBeGreaterThanOrEqual(170);
    expect(headerBox!.width).toBeLessThanOrEqual(280);

    // Configure Show Settings (default performer time = 7m, custom message template)
    await page.getByRole('button', { name: /show settings/i }).click();
    await page.getByLabel('Default Performer Time').fill('7m');
    await page.getByLabel('Group Chat Message Template').fill('Lineup for [Show] on [Date] - [TicketLink]');
    await page.getByRole('button', { name: 'Save Settings' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10000 });

    // Add single performer and verify 7m default time
    await page.getByRole('button', { name: /\+ add performer/i }).first().click();
    const combobox = page.getByPlaceholder('Type performer name...');
    await combobox.fill(manualPerf);
    await combobox.press('Enter');
    await expect(page.getByText(manualPerf)).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('button', { name: new RegExp(`Stage time 7m for ${manualPerf}`, 'i') })).toBeVisible();

    // Multi-line paste 3 performers into next empty slot
    await page.getByRole('button', { name: /\+ add performer/i }).first().click();
    const pasteTarget = page.getByPlaceholder('Type performer name...');
    await pasteTarget.evaluate(
      (el, text) => {
        const dt = new DataTransfer();
        dt.setData('text/plain', text);
        el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
      },
      `${pastePerf1}\n${pastePerf2}\n${pastePerf3}`
    );

    await expect(page.getByText(pastePerf1)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(pastePerf2)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(pastePerf3)).toBeVisible({ timeout: 10000 });

    // Copy run order & verify clipboard
    await page.getByRole('button', { name: /copy run order for/i }).first().click();
    const copiedRunOrder = await page.evaluate(() => navigator.clipboard.readText());
    expect(copiedRunOrder.replace(/\r\n/g, '\n')).toBe(
      `${manualPerf} - 7m\n${pastePerf1} - 7m\n${pastePerf2} - 7m\n${pastePerf3} - 7m`
    );

    // Copy group chat message & verify clipboard
    await page.getByRole('button', { name: /copy group chat message for/i }).first().click();
    const copiedMsg = await page.evaluate(() => navigator.clipboard.readText());
    expect(copiedMsg).toContain(`Lineup for ${showTitle} on`);
    expect(copiedMsg).toContain('https://tickets.example.com/e2e');

    // Copy & edit ticket link
    await page.getByRole('button', { name: /copy ticket link for/i }).first().click();
    const copiedUrl = await page.evaluate(() => navigator.clipboard.readText());
    expect(copiedUrl).toBe('https://tickets.example.com/e2e');

    await page.getByRole('button', { name: /edit ticket link for/i }).first().click();
    await page.getByLabel('Ticket URL').fill('https://tickets.example.com/e2e-updated');
    await page.getByRole('button', { name: 'Save Ticket Link' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 10000 });

    await page.reload();
    await expect(page.getByText(pastePerf1)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(pastePerf3)).toBeVisible();

    // Archive show -> restore from Archived Shows -> archive & permanently delete
    const manageUrl = page.url();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: /^archive show$/i }).click();
    await page.waitForURL((url) => url.href !== manageUrl, { timeout: 10000 });

    await page.goto('/shows/producing');
    await expect(page.getByText(showTitle)).toHaveCount(0, { timeout: 10000 });
    await page.getByText('Archived Shows').click();
    await expect(page.getByText(showTitle)).toBeVisible({ timeout: 10000 });

    await page.getByRole('button', { name: `Restore ${showTitle}` }).click();
    await expect(page.getByText(showTitle)).toHaveCount(0, { timeout: 10000 });
    await page.getByText('Active Shows').click();
    await expect(page.getByText(showTitle)).toBeVisible({ timeout: 10000 });

    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: `Archive ${showTitle}` }).click();
    await expect(page.getByText(showTitle)).toHaveCount(0, { timeout: 10000 });
    await page.getByText('Archived Shows').click();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: `Delete ${showTitle}` }).click();
    await expect(page.getByText(showTitle)).toHaveCount(0, { timeout: 10000 });
  });
});
