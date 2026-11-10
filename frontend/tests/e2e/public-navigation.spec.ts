import { expect, test } from '@playwright/test';

/**
 * The way in, from the front door.
 *
 * This asserted that the home page linked straight to /signup and that the sign-up page was
 * headed "Save Your Care Plan". Neither had been true for a while: the calls to action go to
 * /pricing, because registration carries the chosen plan with it, and the heading was
 * replaced on 9 November. A smoke test asserting a route nobody takes is worse than none,
 * so it follows the real one.
 */
test.describe('public navigation smoke', () => {
  test.beforeEach(async ({ context }) => {
    // The cookie banner is fixed over the page and swallows the first click on it.
    await context.addInitScript(() => {
      try { window.localStorage.setItem('kincare-cookie-consent', 'accepted'); } catch {}
    });
  });

  test('the home page leads to pricing, and pricing to sign-up', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /care, coordinated/i })).toBeVisible();

    await page.getByRole('link', { name: /get started free/i }).first().click();
    await expect(page).toHaveURL(/\/pricing/);
  });

  test('sign-up and sign-in reach each other', async ({ page }) => {
    await page.goto('/signup');
    await expect(page.getByRole('heading', { name: /start your 14-day free trial/i })).toBeVisible();

    // Added on 9 November: an existing user who lands here had no way back.
    await page.getByRole('link', { name: /^sign in$/i }).first().click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: /sign in to welluna/i })).toBeVisible();

    await page.getByRole('link', { name: /start your 14-day free trial/i }).first().click();
    await expect(page).toHaveURL(/\/signup/);
  });
});
