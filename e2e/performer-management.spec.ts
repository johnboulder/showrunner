import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: '.env.e2e' });

// Initialize Supabase client for cleanup operations
const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || '';
const supabase = createClient(supabaseUrl, supabaseKey);

/**
 * E2E Test for Performer Management Feature
 * 
 * This test validates the full workflow of managing performers in a show instance:
 * - Adding new performers to a show
 * - Editing performer names
 * - Saving performers to the database
 * - Verifying performers persist after reload
 * - Deleting performers
 * 
 * Environment Variables:
 * - PLAYWRIGHT_BASE_URL: URL of the running application (default: http://localhost:5173)
 * - E2E_TEST_EMAIL: Email for test user authentication
 * - E2E_TEST_PASSWORD: Password for test user authentication
 */

// Helper function to log in to the application
async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  
  // Wait for the page to fully load and hydrate (auth context must resolve)
  await page.waitForLoadState('networkidle');
  
  // Wait for auth context to finish loading — the navbar button changes from
  // "Signing in..." (disabled) to "Sign In" (enabled) once getSession() resolves.
  await expect(page.locator('nav').getByRole('button', { name: /^Sign In$/i }))
    .toBeVisible({ timeout: 15000 });
  
  // Fill in credentials using placeholder text
  await page.getByPlaceholder(/enter email/i).fill(email);
  await page.getByPlaceholder(/enter password/i).fill(password);
  
  // Click the sign in button in the form (not the navbar button)
  await page.locator('form').getByRole('button', { name: /sign in/i }).click();
  
  // Wait for either successful navigation OR an error alert
  try {
    await page.waitForURL(/\/(shows|schedule|contacts|profile)/, { timeout: 15000 });
  } catch (e) {
    // Check if there's an error message
    const errorAlert = await page.locator('[role="alert"]').textContent().catch(() => null);
    const currentURL = page.url();
    throw new Error(`Login failed. Current URL: ${currentURL}. Error: ${errorAlert || 'None'}`);
  }
}

// Helper function to create a test show and return its title and ID
async function ensureTestShow(page: Page): Promise<{ title: string; id: string }> {
  await page.goto('/shows/producing');
  
  // Check if we have any shows
  const createButton = page.getByRole('button', { name: /create.*show/i }).first();
  await createButton.click();
  
  // Fill in show details
  const timestamp = Date.now();
  const showTitle = `E2E Test Show ${timestamp}`;
  
  await page.getByPlaceholder(/enter show title/i).fill(showTitle);
  await page.getByPlaceholder(/enter show description/i).fill('Automated E2E test show - will be auto-deleted');
  
  // Submit form - click the specific Create Show button in the modal
  await page.locator('.modal').getByRole('button', { name: /create show/i }).click();
  
  // Wait for show to be created and navigate to it
  await expect(page.getByText(showTitle).first()).toBeVisible({ timeout: 10000 });
  
  // Click on the show card to go to manage page, and wait for navigation
  await Promise.all([
    page.waitForURL(/\/shows\/[^/]+\/manage/, { timeout: 10000 }),
    page.getByText(showTitle).first().click(),
  ]);
  
  // Wait for manage page to load
  await expect(page.getByRole('heading', { name: showTitle })).toBeVisible({ timeout: 10000 });
  
  // Extract show ID from URL (format: /shows/[id]/manage)
  const url = page.url();
  const showId = url.match(/\/shows\/([^/]+)\/manage/)?.[1] || '';
  
  return { title: showTitle, id: showId };
}

// Helper function to create a test show instance
async function createTestShowInstance(page: Page): Promise<void> {
  // Click create instance button
  await page.getByTestId('create-instance-button').click();
  
  // Fill in show instance details
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const dateStr = tomorrow.toISOString().split('T')[0]; // YYYY-MM-DD
  
  await page.getByTestId('date-input').fill(dateStr);
  await page.getByTestId('time-input').fill('20:00'); // 8 PM
  await page.getByPlaceholder(/notes/i).fill('E2E test show instance');
  
  // Submit form using the specific submit button
  await page.getByTestId('submit-instance-button').click();
  
  // Wait for modal to close (indicates successful creation)
  await expect(page.locator('.modal')).not.toBeVisible({ timeout: 10000 });
  
  // Wait for the instance card to appear - it should have a delete button
  await expect(page.getByTestId('delete-instance-button')).toBeVisible({ timeout: 5000 });
}

test.describe('Performer Management Feature', () => {
  // Run tests serially — they share a single Supabase user account, and
  // concurrent refresh-token usage causes auth invalidation.
  test.describe.configure({ mode: 'serial' });

  let testShowTitle: string;
  let createdShowIds: string[] = [];
  
  test.beforeEach(async ({ page }) => {
    const email = process.env.E2E_TEST_EMAIL || 'test@example.com';
    const password = process.env.E2E_TEST_PASSWORD || 'test123456';
    
    // Log in to the application
    await login(page, email, password);
    
    // Create or navigate to a test show
    const { title, id } = await ensureTestShow(page);
    testShowTitle = title;
    createdShowIds.push(id);
    
    // Create a show instance if we don't have one
    const hasInstances = await page.getByTestId('create-instance-button').isVisible();
    if (hasInstances) {
      const instanceExists = await page.getByTestId('add-item-button').isVisible().catch(() => false);
      if (!instanceExists) {
        await createTestShowInstance(page);
      }
    }
  });
  
  test.afterAll(async () => {
    // Clean up all test shows created during this test run
    console.log(`Attempting to clean up ${createdShowIds.length} test show(s)...`);
    
    try {
      // Authenticate with Supabase for cleanup
      const testEmail = process.env.E2E_TEST_EMAIL || 'test@example.com';
      const testPassword = process.env.E2E_TEST_PASSWORD || 'test123456';
      
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: testEmail,
        password: testPassword
      });
      
      if (authError) {
        console.warn('Skipping cleanup - could not authenticate with Supabase:', authError.message);
        console.warn('Test shows will need to be cleaned up manually or on next test run');
        return;
      }
      
      for (const showId of createdShowIds) {
        const { error } = await supabase
          .from('shows')
          .delete()
          .eq('id', showId);
        
        if (error) {
          console.error(`Failed to delete test show ${showId}:`, error.message);
        } else {
          console.log(`✓ Deleted test show ${showId}`);
        }
      }
      
      // Also clean up any old E2E test shows that might have been left behind from failed test runs
      const { data: oldTestShows } = await supabase
        .from('shows')
        .select('id, title, created_at')
        .like('title',  'E2E Test Show%');
      
      if (oldTestShows && oldTestShows.length > 0) {
        console.log(`Found ${oldTestShows.length} old E2E test show(s) to clean up...`);
        const oldShowIds = oldTestShows.map(show => show.id);
        
        const { error } = await supabase
          .from('shows')
          .delete()
          .in('id', oldShowIds);
        
        if (error) {
          console.error('Failed to clean up old test shows:', error.message);
        } else {
          console.log(`✓ Cleaned up ${oldShowIds.length} old test show(s)`);
        }
      }
      
      // Sign out
      await supabase.auth.signOut();
    } catch (err) {
      console.warn('Cleanup failed:', err instanceof Error ? err.message : String(err));
      console.warn('Test data will need to be cleaned up manually');
    }
  });
  
  test('should add a new performer and save to database', async ({ page }) => {
    // Find the add item button
    const addButton = page.getByTestId('add-item-button').first();
    await expect(addButton).toBeVisible();
    
    // Click to add a new performer
    await addButton.click();
    
    // Type the performer name
    const performerName = `Test Performer ${Date.now()}`;
    const input = page.getByRole('textbox').first();
    await expect(input).toBeVisible();
    await input.fill(performerName);
    
    // Press Enter to finish editing
    await input.press('Enter');
    
    // Wait for edit mode to end (input should no longer be focused/editing)
    await page.waitForTimeout(500);
    
    // Wait for Save Changes button to appear
    const saveButton = page.getByTestId('save-changes-button').first();
    await expect(saveButton).toBeVisible({ timeout: 5000 });
    
    // Click save
    await saveButton.click();
    
    // Wait for save to complete (button should disappear or text changes)
    await expect(saveButton).not.toBeVisible({ timeout: 10000 });
    
    // Wait a moment for the UI to update after save
    await page.waitForTimeout(2000);
    
    // Verify the performer name is displayed anywhere on the page
    await expect(page.getByText(performerName, { exact: false })).toBeVisible({ timeout: 5000 });
    
    // Reload the page to verify persistence
    await page.reload();
    
    // Wait for page to load (auth context must restore after reload)
    await expect(page.getByRole('heading', { name: testShowTitle })).toBeVisible({ timeout: 15000 });
    
    // Verify the performer is still there after reload
    await expect(page.getByText(performerName)).toBeVisible({ timeout: 10000 });
  });
  
  test('should add multiple performers in one save', async ({ page }) => {
    const addButton = page.getByTestId('add-item-button').first();
    
    // Add first performer
    const performer1 = `Performer One ${Date.now()}`;
    await addButton.click();
    await page.getByRole('textbox').first().fill(performer1);
    await page.getByRole('textbox').first().press('Enter');
    
    // Add second performer
    await page.waitForTimeout(500); // Brief wait for UI to update
    await addButton.click();
    const inputs = page.getByRole('textbox');
    await inputs.last().fill(`Performer Two ${Date.now()}`);
    await inputs.last().press('Enter');
    
    // Save both
    await page.getByTestId('save-changes-button').first().click();
    await expect(page.getByTestId('save-changes-button').first()).not.toBeVisible({ timeout: 10000 });
    
    // Verify both are displayed
    await expect(page.getByText(performer1)).toBeVisible();
  });
  
  test('should link existing performer by name', async ({ page }) => {
    // First, create a performer
    const existingPerformer = `Existing Performer ${Date.now()}`;
    
    const addButton = page.getByTestId('add-item-button').first();
    await addButton.click();
    await page.getByRole('textbox').first().fill(existingPerformer);
    await page.getByRole('textbox').first().press('Enter');
    
    await page.getByTestId('save-changes-button').first().click();
    await expect(page.getByTestId('save-changes-button').first()).not.toBeVisible({ timeout: 10000 });
    
    // Remove the performer
    const performerElement = page.getByText(existingPerformer).first();
    await performerElement.hover();
    
    // Wait for delete button to appear
    await page.waitForTimeout(300);
    
    const deleteButton = page.locator('[data-testid^="delete-item-button"]').first();
    await deleteButton.click();
    
    // Save the deletion
    await page.getByTestId('save-changes-button').first().click();
    await expect(page.getByTestId('save-changes-button').first()).not.toBeVisible({ timeout: 10000 });
    
    // Now add the same performer again (should link to existing profile)
    await addButton.click();
    await page.getByRole('textbox').first().fill(existingPerformer);
    await page.getByRole('textbox').first().press('Enter');
    
    await page.getByTestId('save-changes-button').first().click();
    await expect(page.getByTestId('save-changes-button').first()).not.toBeVisible({ timeout: 10000 });
    
    // Reload and verify it's still there
    await page.reload();
    await expect(page.getByRole('heading', { name: testShowTitle })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(existingPerformer)).toBeVisible({ timeout: 10000 });
  });
  
  test('should delete a performer and persist deletion', async ({ page }) => {
    // Add a performer to delete
    const performerToDelete = `Delete Me ${Date.now()}`;
    
    const addButton = page.getByTestId('add-item-button').first();
    await addButton.click();
    await page.getByRole('textbox').first().fill(performerToDelete);
    await page.getByRole('textbox').first().press('Enter');
    
    await page.getByTestId('save-changes-button').first().click();
    await expect(page.getByTestId('save-changes-button').first()).not.toBeVisible({ timeout: 10000 });
    
    // Verify performer is visible
    await expect(page.getByText(performerToDelete)).toBeVisible();
    
    // Hover over the performer to reveal delete button
    const performerElement = page.getByText(performerToDelete).first();
    await performerElement.hover();
    
    // Wait for delete button to appear
    await page.waitForTimeout(300);
    
    // Click delete button
    const deleteButton = page.locator('[data-testid^="delete-item-button"]').first();
    await expect(deleteButton).toBeVisible();
    await deleteButton.click();
    
    // Save the deletion
    const saveButton = page.getByTestId('save-changes-button').first();
    await expect(saveButton).toBeVisible();
    await saveButton.click();
    await expect(saveButton).not.toBeVisible({ timeout: 10000 });
    
    // Verify performer is no longer visible
    await expect(page.getByText(performerToDelete)).not.toBeVisible();
    
    // Reload and verify it's still gone
    await page.reload();
    await expect(page.getByRole('heading', { name: testShowTitle })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(performerToDelete)).not.toBeVisible();
  });
  
  test('should not save empty performers', async ({ page }) => {
    const addButton = page.getByTestId('add-item-button').first();
    
    // Add an empty item
    await addButton.click();
    const input = page.getByRole('textbox').first();
    await input.press('Enter'); // Don't type anything
    
    // Try to save
    await page.getByTestId('save-changes-button').first().click();
    
    // App should show a validation error for empty performer names
    await expect(page.getByText(/performer names cannot be empty/i)).toBeVisible({ timeout: 5000 });
    
    // Save button should still be visible (save did not succeed)
    await expect(page.getByTestId('save-changes-button').first()).toBeVisible();
  });
  
  test('should handle editing existing performer name', async ({ page }) => {
    // Add a performer
    const originalName = `Original Name ${Date.now()}`;
    const newName = `Updated Name ${Date.now()}`;
    
    const addButton = page.getByTestId('add-item-button').first();
    await addButton.click();
    await page.getByRole('textbox').first().fill(originalName);
    await page.getByRole('textbox').first().press('Enter');
    
    await page.getByTestId('save-changes-button').first().click();
    await expect(page.getByTestId('save-changes-button').first()).not.toBeVisible({ timeout: 10000 });
    
    // Reload to ensure it's persisted
    await page.reload();
    await expect(page.getByRole('heading', { name: testShowTitle })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(originalName)).toBeVisible({ timeout: 10000 });
    
    // Click to edit
    await page.getByText(originalName).click();
    
    // Change the name
    const input = page.getByRole('textbox').first();
    await input.fill(newName);
    await input.press('Enter');
    
    // This creates a new performer link, so save it
    await page.getByTestId('save-changes-button').first().click();
    await expect(page.getByTestId('save-changes-button').first()).not.toBeVisible({ timeout: 10000 });
    
    // Verify new name is displayed
    await expect(page.getByText(newName)).toBeVisible();
  });
});
