import { expect, test } from '@playwright/test';

test.describe('screen reader compatibility smoke', () => {
  test('public pages expose expected landmarks, headings, and named navigation', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Primary' }).first()).toBeVisible();
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: /care, coordinated/i })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Welluna home' })).toBeVisible();
    await expect(page.getByRole('link', { name: /start for free/i }).first()).toBeVisible();

    await page.goto('/accessibility');
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: /accessibility/i })).toBeVisible();
    await expect(page.getByRole('navigation', { name: /legal links/i })).toBeVisible();

    await page.goto('/terms');
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: /terms of service/i })).toBeVisible();

    await page.goto('/privacy');
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: /privacy policy/i })).toBeVisible();
  });

  test('auth forms expose screen-reader-friendly labels, controls, and status text', async ({ page }) => {
    await page.goto('/signup');
    await expect(page.getByRole('heading', { name: /save your care plan/i })).toBeVisible();
    await expect(page.getByLabel('First name')).toBeVisible();
    await expect(page.getByLabel('Last name')).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Password' })).toBeVisible();
    await expect(page.getByRole('button', { name: /show password/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /create account/i })).toBeVisible();
    await expect(page.getByText(/use at least 12 characters/i)).toBeVisible();

    await page.goto('/login');
    await expect(page.getByRole('heading', { name: /sign in to welluna/i })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Password' })).toBeVisible();
    await expect(page.getByRole('button', { name: /show password/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /^sign in$/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /forgot password/i })).toBeVisible();
  });
});
