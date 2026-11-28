import { test, expect } from '@playwright/test';

const ROUTES = [
  '/',
  '/events',
  '/gallery',
  '/login',
  '/verify',
  '/terms',
  '/privacy',
  '/contact',
  '/403',
  '/404',
];

const motionResults = [];

test.describe('S-N2 Motion Coverage Audit', () => {
  for (const route of ROUTES) {
    test(`Route "${route}" renders at least one motion element [data-motion]`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(600);

      const motionElements = await page.locator('[data-motion]').all();
      const count = motionElements.length;

      // Extract types of motion elements found
      const motionTypes = await Promise.all(
        motionElements.map(async (el) => {
          return await el.getAttribute('data-motion');
        })
      );
      const uniqueTypes = Array.from(new Set(motionTypes.filter(Boolean)));

      motionResults.push({
        route,
        count,
        types: uniqueTypes.join(', ') || 'none',
      });

      expect(count).toBeGreaterThanOrEqual(1);
    });
  }

  test.afterAll(() => {
    console.log('\n================== S-N2 MOTION AUDIT TABLE ==================');
    console.table(motionResults);
    console.log('=============================================================\n');
  });
});
