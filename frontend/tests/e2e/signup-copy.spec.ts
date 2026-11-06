import { expect, test } from '@playwright/test';

/**
 * The wording on the sign-up page, as the client specified it.
 *
 * Copy has no compiler and no type to check it, so a rename or a tidy-up can quietly undo a
 * line somebody asked for in writing. Each string below was given as an exact replacement;
 * the absences matter as much as the presences, and "No credit card required" is forbidden
 * rather than merely absent — the trial does take a card at the end of it.
 */
test.describe('sign-up page copy', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/signup');
  });

  test('carries the agreed hero copy', async ({ page }) => {
    const hero = page.locator('section').first();

    await expect(hero).toContainText(/create your account/i);
    await expect(hero).toContainText(
      'Keep medications, appointments, and family care details together in one secure place, and keep everyone who helps on the same page.',
    );
    await expect(hero).toContainText('Start with a 14-day free trial.');
    await expect(hero).toContainText(
      'Track medications, appointments, symptoms, bills, and more for the people you care for.',
    );
    await expect(hero).toContainText('Invite your Care Circle and choose exactly what each person can see.');
    await expect(hero).toContainText("Your family's information stays private.");
  });

  test('no longer carries the copy it replaced', async ({ page }) => {
    const body = page.locator('body');

    await expect(body).not.toContainText('Keep medications, appointments, and family care details in one secure place.');
    await expect(body).not.toContainText('Healthcare-grade security');
    await expect(body).not.toContainText('No credit card required');
  });
});
