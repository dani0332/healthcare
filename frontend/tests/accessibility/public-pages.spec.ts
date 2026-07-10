import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const publicPages = [
  { path: '/', name: 'home' },
  { path: '/login', name: 'login' },
  { path: '/signup', name: 'signup' },
  { path: '/terms', name: 'terms' },
  { path: '/privacy', name: 'privacy' },
  { path: '/about', name: 'about' },
  { path: '/pricing', name: 'pricing' },
  { path: '/careers', name: 'careers' },
  { path: '/accessibility', name: 'accessibility' },
  { path: '/security', name: 'security' },
];

for (const pageDefinition of publicPages) {
  test(`${pageDefinition.name} has no serious automated accessibility violations`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto(pageDefinition.path);
    await expect(page.locator('body')).toBeVisible();
    await page.getByRole('button', { name: 'Dismiss' }).click({ timeout: 2_000 }).catch(() => undefined);
    await page.getByRole('button', { name: 'Open Next.js Dev Tools' }).evaluate((element) => element.remove()).catch(() => undefined);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    const seriousViolations = results.violations.filter((violation) =>
      ['serious', 'critical'].includes(violation.impact ?? ''),
    );

    expect(seriousViolations).toEqual([]);
  });
}
