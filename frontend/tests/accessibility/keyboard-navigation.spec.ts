import { expect, test } from '@playwright/test';

test.describe('keyboard navigation accessibility', () => {
  test('home page primary navigation is reachable and operable by keyboard', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /care, coordinated/i })).toBeVisible();

    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Welluna home' })).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Features' }).first()).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'How it works' }).first()).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Testimonials' }).first()).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Pricing' }).first()).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/pricing$/);
    await expect(page.getByRole('heading', { name: /simple pricing/i })).toBeVisible();
  });

  test('login form fields and password reveal control are keyboard operable', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: /sign in to welluna/i })).toBeVisible();

    const email = page.getByLabel('Email');
    const password = page.getByRole('textbox', { name: 'Password' });
    const revealPassword = page.getByRole('button', { name: /show password/i });

    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Welluna home' })).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: /create one free/i })).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(email).toBeFocused();
    await page.keyboard.type('caregiver@example.com');

    await page.keyboard.press('Tab');
    await expect(password).toBeFocused();
    await page.keyboard.type('ExamplePassword123!');

    await page.keyboard.press('Tab');
    await expect(revealPassword).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: /hide password/i })).toBeFocused();
  });
});
