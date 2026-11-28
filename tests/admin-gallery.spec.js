import { test, expect } from '@playwright/test';

test.describe('Admin Gallery & Error Boundary Regression', () => {
  test('/admin/gallery loads without error boundary crash and handles loading state safely', async ({ page }) => {
    const pageErrors = [];

    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    // Mock authenticated admin session
    await page.addInitScript(() => {
      const session = {
        access_token: 'mock-jwt-token',
        refresh_token: 'mock-refresh-token',
        expires_at: Math.floor(Date.now() / 1000) + 360000,
        token_type: 'bearer',
        user: {
          id: '00000000-0000-0000-0000-000000000001',
          aud: 'authenticated',
          role: 'authenticated',
          email: 'principal@francisxavier.ac.in',
          user_metadata: { full_name: 'Dr. V. Velmurugan' },
        },
      };
      window.localStorage.setItem('cc-fxec-auth', JSON.stringify(session));
    });

    await page.route('**/auth/v1/user*', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: '00000000-0000-0000-0000-000000000001',
          aud: 'authenticated',
          role: 'authenticated',
          email: 'principal@francisxavier.ac.in',
          user_metadata: { full_name: 'Dr. V. Velmurugan' },
        }),
      });
    });

    await page.route('**/rest/v1/profiles*', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{
          id: '00000000-0000-0000-0000-000000000001',
          email: 'principal@francisxavier.ac.in',
          full_name: 'Dr. V. Velmurugan',
          role: 'admin',
          is_active: true,
        }]),
      });
    });

    await page.goto('/admin/gallery', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    // Verify Error Boundary is NOT visible
    const errorCard = page.locator('text=Something went wrong');
    await expect(errorCard).not.toBeVisible();

    // Verify no unhandled page errors (e.g. ReferenceError: Spinner is not defined)
    expect(pageErrors).toEqual([]);

    // Verify the admin gallery header is displayed
    const heading = page.locator('text=Public Gallery Moments Review');
    await expect(heading).toBeVisible();
  });
});
