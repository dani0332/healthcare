import { expect, test } from '@playwright/test';

/**
 * One page title across the application.
 *
 * Every screen used to roll its own: nineteen of them, between them seven sizes, three
 * weights, eight shades of near-black and six letter-spacings. They all resolved to Inter,
 * so the font family was never the problem -- "Contacts" at 38px/500 beside "Settings" at
 * 34px/700 simply reads as two different typefaces, which is what was reported twice.
 *
 * This asserts the shape of the rule rather than visiting every page, because the pages
 * behind it need a signed-in session and this suite does not have one. The rule is what the
 * pages share; if it holds and they all carry `page-title`, they cannot disagree.
 */
test.describe('page title typography', () => {
  test('resolves to a single size, weight and colour', async ({ page }) => {
    await page.goto('/');

    const resolved = await page.evaluate(() => {
      const probe = document.createElement('h1');
      probe.className = 'page-title';
      probe.textContent = 'Probe';
      document.body.appendChild(probe);
      const cs = getComputedStyle(probe);
      const out = {
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        color: cs.color,
        letterSpacing: cs.letterSpacing,
        fontFamily: cs.fontFamily,
      };
      probe.remove();
      return out;
    });

    // 36px at desktop width, from the one rule in globals.css.
    expect(resolved.fontSize).toBe('36px');
    expect(resolved.fontWeight).toBe('600');
    expect(resolved.color).toBe('rgb(26, 46, 34)');
    expect(resolved.fontFamily).toContain('Inter');
  });

  test('is defined exactly once, so there is nothing to drift against', async ({ page }) => {
    await page.goto('/');

    const definitions = await page.evaluate(() => {
      let base = 0;
      let responsive = 0;
      for (const sheet of document.styleSheets) {
        let rules: CSSRuleList;
        try {
          rules = sheet.cssRules;
        } catch {
          continue;
        }
        const walk = (list: CSSRuleList, inMedia: boolean) => {
          for (const rule of list) {
            if (rule instanceof CSSMediaRule) {
              walk(rule.cssRules, true);
              continue;
            }
            if (rule instanceof CSSStyleRule && rule.selectorText?.includes('.page-title')) {
              if (inMedia) responsive += 1;
              else base += 1;
            }
          }
        };
        walk(rules, false);
      }
      return { base, responsive };
    });

    expect(definitions.base).toBe(1);
    expect(definitions.responsive).toBe(1);
  });
});
