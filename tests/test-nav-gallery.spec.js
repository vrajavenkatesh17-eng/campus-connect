import { test, expect } from '@playwright/test';

test('navigate to gallery and events calendar', async ({ page }) => {
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => {
    errors.push(err.message);
  });

  // 1. Visit /gallery
  console.log('Testing /gallery...');
  await page.goto('/gallery');
  await page.waitForLoadState('networkidle');
  console.log('Gallery page loaded. Page title:', await page.title());
  console.log('Gallery errors:', errors);

  // 2. Visit /events?tab=calendar
  console.log('Testing /events?tab=calendar...');
  errors.length = 0;
  await page.goto('/events?tab=calendar');
  await page.waitForLoadState('networkidle');
  console.log('Current URL after navigation:', page.url());
  console.log('Events/Calendar errors:', errors);
});
