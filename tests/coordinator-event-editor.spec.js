import { test, expect } from '@playwright/test';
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

async function mockCoordinatorEnv(page, { existingDraft = null, overlapConflict = false } = {}) {
  const userId = '00000000-0000-0000-0000-000000000303';
  const email = '4tman.36@gmail.com';
  const requests = {
    createdEvents: [],
    updatedEvents: [],
    createdSpeakers: [],
    venueChecks: [],
  };

  await page.addInitScript(({ userId, email }) => {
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
        user_metadata: { full_name: 'Krish Coordinator' },
      },
    };
    window.localStorage.setItem('cc-fxec-auth', JSON.stringify(session));
    window.localStorage.setItem('campus_connect_theme', 'light');
    window.localStorage.setItem('cc_theme', 'light');
  }, { userId, email });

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

    if (req.method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: corsHeaders, body: '' });
    }

    if (url.includes('/auth/v1/user')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify({ id: userId, aud: 'authenticated', role: 'authenticated', email }),
      });
    }

    if (url.includes('/rest/v1/profiles')) {
      const p = {
        id: userId,
        email,
        name: 'Krish Coordinator',
        nickname: 'KRISH',
        role: 'coordinator',
        department_id: '00000000-0000-0000-0000-000000000d01',
        departments: { id: '00000000-0000-0000-0000-000000000d01', code: 'CSE', name: 'Computer Science and Engineering' },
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

    if (url.includes('/rest/v1/venues')) {
      const venues = [
        { id: 'venue-1', name: 'APJ Kalam Auditorium', capacity: 250, building: 'Main Block', is_active: true },
        { id: 'venue-2', name: 'CSE Seminar Hall', capacity: 80, building: 'CS Block', is_active: true },
      ];
      return route.fulfill({ status: 200, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify(venues) });
    }

    if (url.includes('/rest/v1/departments')) {
      const depts = [
        { id: 'dept-1', code: 'CSE', name: 'Computer Science and Engineering' },
        { id: 'dept-2', code: 'ECE', name: 'Electronics and Communication Engineering' },
      ];
      return route.fulfill({ status: 200, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify(depts) });
    }

    if (url.includes('/rest/v1/speakers')) {
      let bodyJson = {};
      try { bodyJson = req.postDataJSON() || {}; } catch {}
      requests.createdSpeakers.push(bodyJson);
      const speaker = { id: 'speaker-1', ...bodyJson };
      const isSingle = req.headers().accept?.includes('vnd.pgrst.object');
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify(isSingle ? speaker : [speaker]),
      });
    }

    if (url.includes('/rest/v1/event_departments')) {
      return route.fulfill({ status: 201, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify([]) });
    }

    if (url.includes('/rest/v1/events')) {
      if (req.method() === 'POST') {
        let bodyJson = {};
        try { bodyJson = req.postDataJSON() || {}; } catch {}
        requests.createdEvents.push(bodyJson);
        const created = { id: 'evt-draft-new', ...bodyJson };
        const isSingle = req.headers().accept?.includes('vnd.pgrst.object');
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          headers: corsHeaders,
          body: JSON.stringify(isSingle ? created : [created]),
        });
      }
      if (req.method() === 'PATCH') {
        let bodyJson = {};
        try { bodyJson = req.postDataJSON() || {}; } catch {}
        requests.updatedEvents.push(bodyJson);
        const updated = { id: existingDraft?.id || 'evt-draft-new', ...bodyJson };
        const isSingle = req.headers().accept?.includes('vnd.pgrst.object');
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: corsHeaders,
          body: JSON.stringify(isSingle ? updated : [updated]),
        });
      }
      // GET venue conflict check vs GET edit event vs GET coordinator events
      if (url.includes('venue_id=eq.')) {
        requests.venueChecks.push(url);
        const overlapRows = overlapConflict
          ? [{ id: 'evt-conflict', title: 'AI Symposium', start_time: '2026-12-20T09:30:00Z', end_time: '2026-12-20T12:00:00Z', status: 'approved' }]
          : [];
        return route.fulfill({ status: 200, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify(overlapRows) });
      }
      if (existingDraft && url.includes(`id=eq.${existingDraft.id}`)) {
        const isSingle = req.headers().accept?.includes('vnd.pgrst.object');
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: corsHeaders,
          body: JSON.stringify(isSingle ? existingDraft : [existingDraft]),
        });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify([]) });
    }

    return route.fulfill({ status: 200, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify([]) });
  });

  return requests;
}

test.describe('Coordinator Event Proposal Wizard (/coordinator/events/new)', () => {
  test('renders Propose Event without error boundary and completes all 5 wizard steps', async ({ page }) => {
    const pageErrors = [];
    const boundaryErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && msg.text().includes('GlobalErrorBoundary')) {
        boundaryErrors.push(msg.text());
      }
    });

    const requests = await mockCoordinatorEnv(page);

    // Reproduce exact user flow: /coordinator/sessions -> click "+ Propose Event"
    await page.goto('http://localhost:4173/coordinator/sessions', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Propose Event/i }).first().click();

    await expect(page).toHaveURL(/\/coordinator\/events\/new/);
    await expect(page.getByText('Something went wrong')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Propose New Event' })).toBeVisible();
    await expect(page.getByText('Session Basics')).toBeVisible();

    // Verify Stepper does not leak unknown props or render duplicate footer buttons
    await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0);

    // Step 1 validation blocks advance on empty required fields
    await page.getByRole('button', { name: /Next: Speaker Credentials/i }).click();
    await expect(page.getByText('Event title is required.')).toBeVisible();

    // Fill Step 1 Basics
    await page.getByPlaceholder('e.g., Next-Gen Cloud Architecture & Microservices').fill('Edge AI Campus Workshop');
    await page.getByPlaceholder(/Provide an overview of the session/i).fill('Hands-on session covering edge inference on embedded devices.');

    const futureDate = '2027-01-15';
    const dateInputs = page.locator('input[type="date"]');
    await dateInputs.nth(0).fill(futureDate);
    const timeInputs = page.locator('input[type="time"]');
    await timeInputs.nth(0).fill('10:00');
    await timeInputs.nth(1).fill('12:30');

    await page.getByRole('button', { name: /Next: Speaker Credentials/i }).click();

    // Step 2 Speaker (verifies AppCheck renders cleanly with helper & no ReferenceError)
    await expect(page.getByText('Guest Speaker Credentials')).toBeVisible();
    const consentCheck = page.getByRole('checkbox', { name: /Speaker Consent/i });
    await expect(consentCheck).toBeVisible();
    await expect(page.getByText(/featured in the public landing showcase/i)).toBeVisible();
    await consentCheck.click();
    await expect(consentCheck).toHaveAttribute('aria-checked', 'true');

    await page.getByPlaceholder('e.g., Dr. Sundar Ramanathan').fill('Dr. Meera Krishnan');
    await page.getByPlaceholder('e.g., Principal Cloud Architect').fill('Director of Applied AI');
    await page.getByPlaceholder('e.g., Amazon Web Services, Zoho, IIT').fill('Zoho Corp');
    await page.getByRole('button', { name: /Next: Venue & Seats/i }).click();

    // Auto-save draft should have persisted status: 'draft'
    expect(requests.createdEvents.length).toBeGreaterThanOrEqual(1);
    expect(requests.createdEvents[0].status).toBe('draft');

    // Step 3 Venue & Seats
    await expect(page.getByText('Venue Allocation & Capacity')).toBeVisible();
    await page.getByRole('combobox', { name: 'Campus Venue' }).click();
    await page.getByRole('option', { name: /APJ Kalam Auditorium/i }).click();
    await page.getByLabel('Registration Deadline (Optional)').fill('2027-01-10');
    await page.getByRole('button', { name: /Next: Poster Upload/i }).click();

    // Step 4 Poster
    await expect(page.getByText('Event Promotional Artwork')).toBeVisible();
    await page.getByRole('button', { name: /Next: Review & Submit/i }).click();

    // Step 5 Review & Submit
    await expect(page.getByText('Final Proposal Review')).toBeVisible();
    await expect(page.getByText('Edge AI Campus Workshop')).toBeVisible();
    await expect(page.getByText('Dr. Meera Krishnan')).toBeVisible();
    await expect(page.getByText(/All required fields are validated/i)).toBeVisible();

    await page.getByRole('button', { name: /Submit Event for Approval/i }).click();
    await expect(page).toHaveURL(/\/coordinator$/);
    const submitted = requests.updatedEvents[requests.updatedEvents.length - 1];
    expect(submitted.status).toBe('pending');
    expect(submitted.registration_deadline).toBe('2027-01-10T18:29:59.000Z');

    expect(pageErrors).toEqual([]);
    expect(boundaryErrors).toEqual([]);
  });

  test('renders edit mode (/coordinator/events/:id/edit) without crash', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await mockCoordinatorEnv(page, {
      existingDraft: {
        id: 'evt-draft-1',
        title: 'Existing Robotics Seminar',
        description: 'Autonomous systems showcase.',
        event_type: 'seminar',
        venue_id: 'venue-1',
        custom_venue: null,
        is_all_departments: true,
        start_time: '2027-02-10T04:30:00.000Z',
        end_time: '2027-02-10T06:30:00.000Z',
        registration_deadline: '2027-02-05',
        seat_capacity: 150,
        status: 'draft',
        speakers: {
          id: 'speaker-1',
          name: 'Prof. Anand',
          designation: 'Head of Robotics',
          company: 'IIT Madras',
          bio: '12 years experience',
          linkedin_url: '',
        },
        event_departments: [],
      },
    });

    await page.goto('http://localhost:4173/coordinator/events/evt-draft-1/edit', { waitUntil: 'networkidle' });
    await expect(page.getByText('Something went wrong')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Edit Event Proposal' })).toBeVisible();
    await expect(page.getByLabel(/Event Title/i)).toHaveValue('Existing Robotics Seminar');
    expect(pageErrors).toEqual([]);
  });
});
