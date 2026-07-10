import { expect, test } from '@playwright/test';

test.describe('public navigation smoke', () => {
  test('home page can navigate to sign up and login', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /care, coordinated/i })).toBeVisible();

    await page.getByRole('link', { name: /start for free/i }).first().click();
    await expect(page).toHaveURL(/\/signup/);
    await expect(page.getByRole('heading', { name: /save your care plan/i })).toBeVisible();

    await page.getByRole('link', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: /sign in to welluna/i })).toBeVisible();
  });
});
