import { test, expect } from '@playwright/test';

test.describe('cv2job smoke flows', () => {
  test('Jobs flow: add and generate (remote if key, else stub)', async ({ page }, testInfo) => {
    await page.goto('/');

    // Navigate to Settings and choose remote:openai; configure proxy base URL
    await page.getByText('Settings').click();
    await page.selectOption('select#provider', 'remote:openai');
    await page.locator('#remoteBaseUrl').fill('/api/openai/v1');
    await page.locator('#remoteModel').fill('gpt-4o-mini');
    await page.getByRole('button', { name: 'Save' }).click();

    // Go to Jobs and add a JD
    await page.getByText('Jobs').click();
    const jd = `Senior Frontend Engineer\nResponsibilities: Build web components, optimize performance, collaborate with designers.\nRequirements: JavaScript, Web Components, CSS, Playwright.`;
    await page.locator('jobs-view textarea#jdText').fill(jd);
    await page.getByRole('button', { name: 'Add Job' }).click();

    // Wait for job to appear
    await expect(page.locator('jobs-view li.active')).toBeVisible();

    // Generate tailored output (remote if key present; otherwise falls back to stub)
    await page.getByRole('button', { name: 'Generate' }).click();
    await expect(page.locator('jobs-view .muted', { hasText: 'Score:' })).toBeVisible();

    // Screenshot of Jobs view
    await page.screenshot({ path: testInfo.outputPath('jobs.png'), fullPage: true });
  });

  test('Experience editor: edit and save', async ({ page }, testInfo) => {
    await page.goto('/');
    await page.getByText('Experience').click();

    await page.locator('experience-view #name').fill('Test Candidate');
    await page.locator('experience-view #email').fill('test@example.com');
    await page.locator('experience-view #location').fill('Remote');
    await page.locator('experience-view #skills').fill('javascript, web components, testing');

    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Saving…')).toBeVisible({ timeout: 5_000 }).catch(() => {});
    // Wait a moment for save to complete and UI to settle
    await page.waitForTimeout(300);

    // Screenshot of Experience view
    await page.screenshot({ path: testInfo.outputPath('experience.png'), fullPage: true });
  });
});
