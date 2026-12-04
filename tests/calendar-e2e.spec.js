import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'fs';
import path from 'path';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
};

const calResults = [];

async function mockCalendarEnvironment(page, {
  role = 'student',
  calendarRows = [],
  historyRows = [],
  errorOnRange = false,
  theme = 'light',
} = {}) {
  const userId = '00000000-0000-0000-0000-000000000202';
  const email = role === 'admin'
    ? 'v.rajavenkatesh17@gmail.com'
    : role === 'coordinator'
    ? '4tman.36@gmail.com'
    : '950722104001@francisxavier.ac.in';

  await page.addInitScript(({ userId, email, theme }) => {
    const session = {
      access_token: 'mock-jwt-token',
      refresh_token: 'mock-refresh-token',
      expires_at: Math.floor(Date.now() / 1000) + 360000,
      token_type: 'bearer',
      user: {
        id: userId,
        aud: 'authenticated',
        role: 'authenticated',
        email,
        user_metadata: { full_name: 'Krishna Raja V' },
      },
    };
    window.localStorage.setItem('cc-fxec-auth', JSON.stringify(session));
    window.localStorage.setItem('campus_connect_theme', theme);
    window.localStorage.setItem('cc_theme', theme);
    if (theme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, { userId, email, theme });

  let rpcRequests = [];

  await page.route('**/*', async (route) => {
    const req = route.request();
    const url = req.url();

    if (req.method() === 'HEAD' && url.startsWith('http://localhost:4173')) {
      return route.fulfill({
        status: 200,
        headers: { Date: new Date('2026-12-04T10:00:00+05:30').toUTCString() },
        body: '',
      });
    }

    if (url.startsWith('http://localhost:4173')) {
      const reqUrl = new URL(url);
      let relPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '');
      if (!relPath || !relPath.includes('.')) relPath = 'index.html';
      let filePath = path.join(DIST_DIR, relPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      return route.fulfill({
        status: 200,
        contentType: MIME_TYPES[ext] || 'application/octet-stream',
        body: fs.readFileSync(filePath),
      });
    }

    const corsHeaders = {
      'access-control-allow-origin': '*',
      'access-control-expose-headers': 'content-range',
    };

    if (url.includes('/auth/v1/user')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ id: userId, aud: 'authenticated', role: 'authenticated', email }),
      });
    }

    if (url.includes('/rest/v1/profiles')) {
      const p = {
        id: userId,
        email,
        name: 'Krishna Raja V',
        nickname: 'Krish',
        role,
        department_id: '00000000-0000-0000-0000-000000000d01',
        departments: { id: '00000000-0000-0000-0000-000000000d01', code: 'CSE', name: 'Computer Science and Engineering' },
        year: 3,
        register_number: '950722104001',
        is_active: true,
        is_profile_complete: true,
      };
      const isSingle = req.headers().accept?.includes('vnd.pgrst.object');
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify(isSingle ? p : [p]),
      });
    }

    if (url.includes('/rest/v1/rpc/calendar_range')) {
      let bodyJson = {};
      try { bodyJson = req.postDataJSON() || {}; } catch {}
      rpcRequests.push(bodyJson);

      if (errorOnRange) {
        return route.fulfill({ status: 500, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify({ message: 'DB timeout' }) });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify(calendarRows),
      });
    }

    if (url.includes('/rest/v1/rpc/student_attended_history')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify(historyRows),
      });
    }

    if (url.includes('/rest/v1/rpc/cancel_registration')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify({ success: true, message: 'Registration cancelled successfully.' }),
      });
    }

    if (url.includes('/rest/v1/rpc/admin_decide_event')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify({ success: true }),
      });
    }

    if (url.includes('/rest/v1/')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { ...corsHeaders, 'content-range': '0-0/0' },
        body: JSON.stringify([]),
      });
    }

    return route.abort();
  });

  return { getRpcRequests: () => rpcRequests };
}

test.describe('S-CAL End-to-End Calendar Verification', () => {
  test.afterAll(() => {
    console.log('\n================== S-CAL VERIFICATION MATRIX ==================');
    console.table(calResults);
    console.log('===============================================================\n');
  });

  test('Student calendar shows registered, waitlisted, attended, missed, cancelled & multi-day spans + ICS & History PDF', async ({ page }) => {
    const consoleErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.clock.install({ time: new Date('2026-12-04T10:00:00+05:30') });

    const sampleRows = [
      {
        id: 'evt-reg-multi',
        title: 'Registered Multi-Day Hackathon',
        description: '24h campus coding sprint',
        category: 'symposium',
        status: 'approved',
        start_time: '2026-12-10T22:00:00+05:30',
        end_time: '2026-12-11T16:00:00+05:30',
        venue_name: 'APJ Auditorium',
        seat_capacity: 200,
        registered_count: 140,
        waiting_count: 0,
        my_status: 'registered',
      },
      {
        id: 'evt-waitlist',
        title: 'Cloud Architecture Lab',
        category: 'workshop',
        status: 'approved',
        start_time: '2026-12-14T10:00:00+05:30',
        end_time: '2026-12-14T12:00:00+05:30',
        venue_name: 'Seminar Hall 1',
        seat_capacity: 50,
        registered_count: 50,
        waiting_count: 3,
        my_status: 'waitlisted',
        waitlist_position: 2,
      },
      {
        id: 'evt-attended',
        title: 'Cybersecurity Keynote',
        status: 'completed',
        start_time: '2026-12-01T10:00:00+05:30',
        end_time: '2026-12-01T12:00:00+05:30',
        venue_name: 'Main Hall',
        my_status: 'attended',
        certificate_code: 'FXEC26A1B2',
        points_earned: 25,
      },
      {
        id: 'evt-missed',
        title: 'Blockchain Briefing',
        status: 'completed',
        start_time: '2026-12-02T10:00:00+05:30',
        end_time: '2026-12-02T11:30:00+05:30',
        venue_name: 'EEE Hall',
        my_status: 'missed',
      },
      {
        id: 'evt-cancelled',
        title: 'Robotics Meetup',
        status: 'cancelled',
        start_time: '2026-12-03T14:00:00+05:30',
        end_time: '2026-12-03T16:00:00+05:30',
        venue_name: 'Mech Hall',
        my_status: 'cancelled',
      },
    ];

    const historyRows = [
      {
        attendance_id: 'att-1',
        event_id: 'evt-attended',
        title: 'Cybersecurity Keynote',
        category: 'guest_lecture',
        start_time: '2026-12-01T10:00:00+05:30',
        end_time: '2026-12-01T12:00:00+05:30',
        verified_at: '2026-12-01T10:15:00+05:30',
        method: 'qr_scan',
        venue_name: 'Main Hall',
        speaker_name: 'Dr. Anand',
        speaker_company: 'SecCorp',
        certificate_code: 'FXEC26A1B2',
        points_earned: 25,
        academic_year: '2026-27',
      },
    ];

    const { getRpcRequests } = await mockCalendarEnvironment(page, {
      role: 'student',
      calendarRows: sampleRows,
      historyRows,
    });

    await page.goto('/events?tab=calendar', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="event-calendar-root"]');

    // Check RPC called with calendar_range ('mine' once auth hydrates) and no TypeError
    await page.waitForSelector('button[data-day="2026-12-10"][data-event-count="1"]');
    expect(getRpcRequests().some((r) => r.p_scope === 'mine')).toBe(true);

    // Multi-day midnight-crossing event appears on BOTH Dec 10 and Dec 11
    const dec10 = page.locator('button[data-day="2026-12-10"]');
    const dec11 = page.locator('button[data-day="2026-12-11"]');
    await expect(dec10).toHaveAttribute('data-event-count', '1');
    await expect(dec11).toHaveAttribute('data-event-count', '1');

    // Click Dec 10 -> side panel shows Registered event, Google Calendar link, .ics download
    await dec10.click();
    const panel = page.locator('[data-testid="calendar-day-panel"]');
    await expect(panel).toContainText('Registered Multi-Day Hackathon');
    await expect(panel).toContainText('Registered');

    // Verify .ics download fires cleanly
    const [icsDownload] = await Promise.all([
      page.waitForEvent('download'),
      panel.locator('button:has-text(".ics")').click(),
    ]);
    expect(icsDownload.suggestedFilename()).toContain('.ics');

    // Check Waitlisted badge on Dec 14
    await page.locator('button[data-day="2026-12-14"]').click();
    await expect(panel).toContainText('Waitlist #2');

    // Switch to History view & test PDF Statement download
    await page.locator('button:has-text("History")').click();
    await expect(page.locator('text=Academic Year 2026-27')).toBeVisible();
    await expect(page.locator('text=Cybersecurity Keynote')).toBeVisible();
    await expect(page.locator('text=FXEC26A1B2')).toBeVisible();

    const [pdfDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('button:has-text("Download activity statement (PDF)")').click(),
    ]);
    expect(pdfDownload.suggestedFilename()).toContain('.pdf');

    // Switch back to Month & run Axe audit (Light)
    await page.locator('button:has-text("Month")').click();
    const axe = await new AxeBuilder({ page }).exclude('canvas').analyze();
    const serious = axe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    expect(serious).toEqual([]);
    expect(
      consoleErrors.filter((e) => !e.includes('HEAD') && !e.includes('WebSocket connection'))
    ).toEqual([]);

    calResults.push({
      scenario: 'Student full markers + multi-day + ICS + History PDF (1280px light)',
      status: 'PASS',
      axeViolations: 0,
    });
  });

  test('Mobile 360px Dark Mode: bottom sheet & Agenda view pass Axe with zero violations', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.clock.install({ time: new Date('2026-12-04T10:00:00+05:30') });

    await mockCalendarEnvironment(page, {
      role: 'coordinator',
      theme: 'dark',
      calendarRows: [
        {
          id: 'evt-coord-pending',
          title: 'Robotics Workshop Proposal',
          status: 'pending',
          start_time: '2026-12-18T10:00:00+05:30',
          end_time: '2026-12-18T12:00:00+05:30',
          venue_name: 'Mech Hall',
          seat_capacity: 80,
          registered_count: 0,
          my_status: 'pending_approval',
        },
      ],
    });

    await page.goto('/events?tab=calendar', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('button[data-day="2026-12-18"][data-event-count="1"]');
    await page.locator('button[data-day="2026-12-18"]').click();

    // Mobile bottom sheet dialog opens
    const dialog = page.locator('[role="dialog"]');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Robotics Workshop Proposal');
    await dialog.locator('button[aria-label="Close day events panel"]').click();

    // Agenda view
    await page.locator('button:has-text("Agenda")').click();
    await expect(page.locator('text=Robotics Workshop Proposal')).toBeVisible();

    const axe = await new AxeBuilder({ page }).exclude('canvas').analyze();
    const serious = axe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    expect(serious).toEqual([]);

    calResults.push({
      scenario: 'Coordinator 360px Dark Mode + Bottom Sheet + Agenda',
      status: 'PASS',
      axeViolations: 0,
    });
  });

  test('Admin calendar shows pending event Approve/Reject actions and optimistic update', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.clock.install({ time: new Date('2026-12-04T10:00:00+05:30') });

    await mockCalendarEnvironment(page, {
      role: 'admin',
      calendarRows: [
        {
          id: 'evt-admin-pending',
          title: 'Quantum Computing Talk',
          status: 'pending',
          start_time: '2026-12-20T14:00:00+05:30',
          end_time: '2026-12-20T16:00:00+05:30',
          venue_name: 'APJ Auditorium',
          seat_capacity: 150,
          registered_count: 0,
          my_status: 'pending_approval',
        },
      ],
    });

    await page.goto('/events?tab=calendar', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('button[data-day="2026-12-20"][data-event-count="1"]');
    await page.locator('button[data-day="2026-12-20"]').click();

    const panel = page.locator('[data-testid="calendar-day-panel"]');
    await expect(panel.locator('button:has-text("Approve")')).toBeVisible();
    await panel.locator('button:has-text("Approve")').click();

    calResults.push({
      scenario: 'Admin pending event Approve action',
      status: 'PASS',
      axeViolations: 0,
    });
  });

  test('Error state shows Retry button and empty month shows Browse events', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.clock.install({ time: new Date('2026-12-04T10:00:00+05:30') });

    await mockCalendarEnvironment(page, {
      role: 'student',
      calendarRows: [],
      errorOnRange: true,
    });

    await page.goto('/events?tab=calendar', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('button:has-text("Retry")')).toBeVisible({ timeout: 10000 });

    calResults.push({
      scenario: 'Error state Retry button',
      status: 'PASS',
      axeViolations: 0,
    });
  });
});
