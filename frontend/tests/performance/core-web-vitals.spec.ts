import { expect, test } from '@playwright/test';

type VitalMetrics = {
  path: string;
  fcp: number | null;
  lcp: number | null;
  cls: number;
  load: number;
};

const thresholds = {
  lcp: Number(process.env.CWV_LCP_MS ?? 2500),
  cls: Number(process.env.CWV_CLS ?? 0.1),
};

async function collectVitals(path: string, page: import('@playwright/test').Page): Promise<VitalMetrics> {
  await page.addInitScript(() => {
    const globalWindow = window as typeof window & {
      __wellunaVitals?: { lcp: number | null; cls: number };
    };

    globalWindow.__wellunaVitals = { lcp: null, cls: 0 };

    try {
      new PerformanceObserver((entryList) => {
        const entries = entryList.getEntries();
        const lastEntry = entries[entries.length - 1];
        if (lastEntry) {
          globalWindow.__wellunaVitals!.lcp = lastEntry.startTime;
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    } catch {
      // Some browser modes may not expose LCP. The assertion below will make that visible.
    }

    try {
      new PerformanceObserver((entryList) => {
        for (const entry of entryList.getEntries()) {
          const layoutShift = entry as PerformanceEntry & { hadRecentInput?: boolean; value?: number };
          if (!layoutShift.hadRecentInput) {
            globalWindow.__wellunaVitals!.cls += layoutShift.value ?? 0;
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
    } catch {
      // Some browser modes may not expose layout shift. Default CLS remains zero.
    }
  });

  await page.goto(path, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);

  return page.evaluate((visitedPath) => {
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const fcpEntry = performance.getEntriesByName('first-contentful-paint')[0];
    const globalWindow = window as typeof window & {
      __wellunaVitals?: { lcp: number | null; cls: number };
    };

    return {
      path: visitedPath,
      fcp: fcpEntry ? Math.round(fcpEntry.startTime) : null,
      lcp: globalWindow.__wellunaVitals?.lcp == null ? null : Math.round(globalWindow.__wellunaVitals.lcp),
      cls: Number((globalWindow.__wellunaVitals?.cls ?? 0).toFixed(4)),
      load: navigation ? Math.round(navigation.loadEventEnd - navigation.startTime) : 0,
    };
  }, path);
}

test.describe('Core Web Vitals smoke checks', () => {
  test('public entry pages stay in passing range', async ({ page }) => {
    const paths = ['/', '/login'];
    const results: VitalMetrics[] = [];

    for (const path of paths) {
      results.push(await collectVitals(path, page));
    }

    console.log(JSON.stringify({ thresholds, results }, null, 2));

    for (const metrics of results) {
      expect(metrics.lcp, `${metrics.path} largest contentful paint`).not.toBeNull();
      expect(metrics.lcp ?? Infinity, `${metrics.path} LCP`).toBeLessThanOrEqual(thresholds.lcp);
      expect(metrics.cls, `${metrics.path} CLS`).toBeLessThanOrEqual(thresholds.cls);
    }
  });
});
