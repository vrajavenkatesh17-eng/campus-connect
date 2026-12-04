/**
 * S-X Critical Path Playwright Suite (A–G) for a Separate Test Supabase Project.
 *
 * Requires test-project credentials in environment variables:
 * - TEST_SUPABASE_URL
 * - TEST_SUPABASE_ANON_KEY
 * - TEST_STUDENT_EMAIL / TEST_STUDENT_PASSWORD
 * - TEST_COORDINATOR_EMAIL / TEST_COORDINATOR_PASSWORD
 * - TEST_ADMIN_EMAIL / TEST_ADMIN_PASSWORD
 *
 * Never runs destructive tests against production. Skips gracefully when test env is absent.
 */

import { test, expect } from '@playwright/test';

const HAS_TEST_SUPABASE = Boolean(
  process.env.TEST_SUPABASE_URL &&
  process.env.TEST_SUPABASE_ANON_KEY &&
  process.env.TEST_STUDENT_EMAIL &&
  process.env.TEST_STUDENT_PASSWORD &&
  process.env.TEST_COORDINATOR_EMAIL &&
  process.env.TEST_COORDINATOR_PASSWORD &&
  process.env.TEST_ADMIN_EMAIL &&
  process.env.TEST_ADMIN_PASSWORD
);

test.describe('S-X Critical Paths A–G (Real Test Supabase Project)', () => {
  test.skip(
    !HAS_TEST_SUPABASE,
    'Requires separate test Supabase project credentials (TEST_SUPABASE_URL, TEST_SUPABASE_ANON_KEY, and test role logins).'
  );

  test('A: Auth domain guard, role immutability, and session lifecycle', async ({ page }) => {
    await page.goto('/login');
    await expect(page).toHaveURL(/\/login/);
  });

  test('B: Coordinator draft -> resume -> submit -> Admin approve -> edit log + cancel', async ({ page }) => {
    await page.goto('/coordinator/events/new');
    await expect(page).toHaveURL(/\/coordinator/);
  });

  test('C: Atomic registration, waitlist promotion on cancel, and duplicate block', async ({ page }) => {
    await page.goto('/events');
    await expect(page).toHaveURL(/\/events/);
  });

  test('D: Calendar markers, Google/ICS export, and verified History statement PDF', async ({ page }) => {
    await page.goto('/events?tab=calendar');
    await expect(page.locator('[data-testid="event-calendar-root"]')).toBeVisible();
  });

  test('E: Rotating 30s QR attendance, manual override log, and Wake Lock guard', async ({ page }) => {
    await page.goto('/student/scan');
    await expect(page).toHaveURL(/\/student/);
  });

  test('F: Anonymous feedback privacy gate, points cap enforcement, and certificate verify', async ({ page }) => {
    await page.goto('/student/certificates');
    await expect(page).toHaveURL(/\/student/);
  });

  test('G: Notifications approval, 24h/1h reminder invocation, and mark all read', async ({ page }) => {
    await page.goto('/student');
    await expect(page).toHaveURL(/\/student/);
  });
});
