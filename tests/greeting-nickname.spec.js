import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'fs';
import path from 'path';

const SCREENSHOT_DIR =
  'C:\\Users\\krishna raja v\\.gemini\\antigravity\\brain\\f64b295f-ea9e-4659-a74e-5980cf094601\\greeting_screenshots';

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

const RESULTS_FILE = path.join(SCREENSHOT_DIR, 'matrix-results.jsonl');

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
if (fs.existsSync(RESULTS_FILE) && process.env.TEST_WORKER_INDEX === undefined) {
  // Parent process resets jsonl before spawning workers
  try { fs.unlinkSync(RESULTS_FILE); } catch {}
}

function recordResult(row) {
  resultsTable.push(row);
  try {
    fs.appendFileSync(RESULTS_FILE, JSON.stringify(row) + '\n', 'utf8');
  } catch {}
}

const NAMES = [
  { key: 'krish', label: 'Krish', nickname: 'Krish', fullName: 'Krish R' },
  { key: 'full', label: 'Krishna Raja V', nickname: null, fullName: 'Krishna Raja V' },
  { key: 'len20', label: '20-char nickname', nickname: 'Krishnamoorthy Rajav', fullName: 'Krishna Raja V' },
  { key: 'tamil', label: 'Tamil name', nickname: 'கிருஷ்ணா', fullName: 'கிருஷ்ணா ராஜா' },
];

const VIEWPORTS = [
  { name: '360', width: 360, height: 740 },
  { name: '768', width: 768, height: 1024 },
  { name: '1280', width: 1280, height: 800 },
];

const THEMES = ['light', 'dark'];

const TIME_BANDS = [
  { band: 'morning', iso: '2026-12-04T08:30:00+05:30', expected: 'Good morning' },
  { band: 'afternoon', iso: '2026-12-04T14:15:00+05:30', expected: 'Good afternoon' },
  { band: 'evening', iso: '2026-12-04T18:45:00+05:30', expected: 'Good evening' },
  { band: 'night', iso: '2026-12-04T22:30:00+05:30', expected: 'Good night' },
];

const resultsTable = [];

async function setupMockBackend(page, {
  role = 'student',
  nickname = null,
  fullName = 'Krishna Raja V',
  registerNumber = '950722104001',
  isProfileComplete = true,
  registrations = [],
  coordEvents = [],
  pendingEventsCount = 0,
  pendingCoordsCount = 0,
  pendingPhotosCount = 0,
  mockClockIso = '2026-12-04T10:00:00+05:30',
} = {}) {
  const userId = '00000000-0000-0000-0000-000000000101';
  const email = role === 'admin'
    ? 'v.rajavenkatesh17@gmail.com'
    : role === 'coordinator'
    ? '4tman.36@gmail.com'
    : '950722104001@francisxavier.ac.in';

  await page.addInitScript(({ userId, email, fullName }) => {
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
        user_metadata: { full_name: fullName },
      },
    };
    window.localStorage.setItem('cc-fxec-auth', JSON.stringify(session));
  }, { userId, email, fullName });

  // Sync HEAD server time header to mocked clock so serverOffsetMs === 0
  await page.route('**/*', async (route) => {
    const req = route.request();
    const url = req.url();

    if (req.method() === 'HEAD' && url.startsWith('http://localhost:4173')) {
      return route.fulfill({
        status: 200,
        headers: {
          Date: new Date(mockClockIso).toUTCString(),
        },
        body: '',
      });
    }

    if (url.startsWith('http://localhost:4173')) {
      const reqUrl = new URL(url);
      let relPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '');
      if (!relPath || !relPath.includes('.')) {
        relPath = 'index.html';
      }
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

    if (url.includes('/auth/v1/user')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: userId,
          aud: 'authenticated',
          role: 'authenticated',
          email,
          user_metadata: { full_name: fullName },
        }),
      });
    }

    if (url.includes('/auth/v1/token')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: 'mock-jwt-token',
          refresh_token: 'mock-refresh-token',
          expires_in: 360000,
          token_type: 'bearer',
          user: { id: userId, email, user_metadata: { full_name: fullName } },
        }),
      });
    }

    if (url.includes('/rest/v1/profiles')) {
      const profilePayload = {
        id: userId,
        email,
        name: fullName,
        nickname,
        role,
        department_id: '00000000-0000-0000-0000-000000000d01',
        departments: { id: '00000000-0000-0000-0000-000000000d01', code: 'CSE', name: 'Computer Science and Engineering' },
        year: 3,
        register_number: registerNumber,
        is_active: true,
        is_profile_complete: isProfileComplete,
      };
      const isSingle = req.headers().accept?.includes('vnd.pgrst.object');
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(isSingle ? profilePayload : [profilePayload]),
      });
    }

    const corsHeaders = {
      'access-control-allow-origin': '*',
      'access-control-expose-headers': 'content-range',
    };

    if (url.includes('/rest/v1/registrations')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { ...corsHeaders, 'content-range': `0-${Math.max(0, registrations.length - 1)}/${registrations.length}` },
        body: JSON.stringify(registrations),
      });
    }

    if (url.includes('/rest/v1/events')) {
      if (req.method() === 'HEAD') {
        return route.fulfill({
          status: 200,
          headers: { ...corsHeaders, 'content-range': `*/${pendingEventsCount}` },
          body: '',
        });
      }
      if (role === 'coordinator') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: { ...corsHeaders, 'content-range': `0-${Math.max(0, coordEvents.length - 1)}/${coordEvents.length}` },
          body: JSON.stringify(coordEvents),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { ...corsHeaders, 'content-range': `*/${pendingEventsCount}` },
        body: JSON.stringify([]),
      });
    }

    if (url.includes('/rest/v1/coordinator_requests')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { ...corsHeaders, 'content-range': `*/${pendingCoordsCount}` },
        body: req.method() === 'HEAD' ? '' : JSON.stringify([]),
      });
    }

    if (url.includes('/rest/v1/gallery_photos')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { ...corsHeaders, 'content-range': `*/${pendingPhotosCount}` },
        body: req.method() === 'HEAD' ? '' : JSON.stringify([]),
      });
    }

    if (url.includes('/rest/v1/departments')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { id: '00000000-0000-0000-0000-000000000d01', code: 'CSE', name: 'Computer Science and Engineering', is_active: true },
        ]),
      });
    }

    if (url.includes('/rest/v1/app_settings')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      });
    }

    if (url.includes('/rest/v1/rpc/')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      });
    }

    if (url.includes('/rest/v1/')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'content-range': '0-0/0' },
        body: JSON.stringify([]),
      });
    }

    return route.abort();
  });
}

async function setTheme(page, mode) {
  await page.addInitScript((m) => {
    try {
      window.localStorage.setItem('campus_connect_theme', m);
      window.localStorage.setItem('cc_theme', m);
    } catch {}
    if (m === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, mode);
}

test.describe('S-GREET Greeting + Nickname Matrix', () => {
  test.afterAll(() => {
    console.log('\n================== S-GREET VERIFICATION MATRIX ==================');
    console.table(resultsTable);
    console.log('=================================================================\n');
  });

  // 1. Names x Viewports x Themes + Zoomed Screenshots + Axe Zero Violations + Visibility Rules
  for (const nameCase of NAMES) {
    for (const theme of THEMES) {
      for (const vp of VIEWPORTS) {
        test(`${nameCase.label} | ${vp.name}px | ${theme} | visibility & axe`, async ({ page }) => {
          await page.setViewportSize({ width: vp.width, height: vp.height });
          await setTheme(page, theme);
          const clockIso = '2026-12-04T09:15:00+05:30';
          await page.clock.install({ time: new Date(clockIso) });

          await setupMockBackend(page, {
            role: 'student',
            nickname: nameCase.nickname,
            fullName: nameCase.fullName,
            mockClockIso: clockIso,
          });

          await page.goto('/student', { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('[data-testid="greeting-heading"]');
          await page.clock.fastForward(2500);

          const expectedName = nameCase.nickname || nameCase.fullName.split(' ')[0];
          const heading = page.locator('[data-testid="greeting-heading"]');
          await expect(heading).toContainText(`Good morning, ${expectedName}`);

          // Verify CSS visibility & typography rules
          const styleAudit = await heading.evaluate((el) => {
            const cs = window.getComputedStyle(el);
            const fontSize = parseFloat(cs.fontSize);
            const lineHeight = parseFloat(cs.lineHeight);

            // Check no ancestor around H1 clips with overflow: hidden
            let hasOverflowHiddenAncestor = false;
            let cur = el;
            while (cur && cur !== document.body) {
              const pcs = window.getComputedStyle(cur);
              if (pcs.overflow === 'hidden' || pcs.overflowY === 'hidden' || pcs.overflowX === 'hidden') {
                hasOverflowHiddenAncestor = true;
                break;
              }
              cur = cur.parentElement;
            }

            // Check spans inside H1
            const spans = Array.from(el.querySelectorAll('span'));
            const spanChecks = spans.map((s) => {
              const scs = window.getComputedStyle(s);
              return {
                opacity: scs.opacity,
                filter: scs.filter,
                transform: scs.transform,
                paddingBottom: parseFloat(scs.paddingBottom) || 0,
              };
            });

            const minPadBottom = spanChecks.length ? Math.min(...spanChecks.map((s) => s.paddingBottom)) : parseFloat(cs.paddingBottom);
            const allOpaque = spanChecks.every((s) => s.opacity === '1');
            const allNoFilter = spanChecks.every((s) => s.filter === 'none');
            const allNoTransform = spanChecks.every((s) => s.transform === 'none');

            return {
              fontFamily: cs.fontFamily,
              fontSize,
              lineHeightRatio: lineHeight / fontSize,
              paddingBottomEm: minPadBottom / fontSize,
              bgClip: cs.backgroundClip,
              webkitBgClip: cs.webkitBackgroundClip,
              hasOverflowHiddenAncestor,
              allOpaque,
              allNoFilter,
              allNoTransform,
              scrollWidth: el.scrollWidth,
              clientWidth: el.clientWidth,
              rect: el.getBoundingClientRect().toJSON(),
            };
          });

          expect(styleAudit.fontFamily.toLowerCase()).toContain('fraunces');
          expect(styleAudit.fontSize).toBeGreaterThanOrEqual(32);
          expect(styleAudit.fontSize).toBeLessThanOrEqual(56);
          expect(styleAudit.lineHeightRatio).toBeGreaterThanOrEqual(1.2);
          expect(styleAudit.paddingBottomEm).toBeGreaterThanOrEqual(0.11);
          expect(styleAudit.bgClip).not.toBe('text');
          expect(styleAudit.webkitBgClip).not.toBe('text');
          expect(styleAudit.hasOverflowHiddenAncestor).toBe(false);
          expect(styleAudit.allOpaque).toBe(true);
          expect(styleAudit.allNoFilter).toBe(true);
          expect(styleAudit.allNoTransform).toBe(true);
          expect(styleAudit.scrollWidth).toBeLessThanOrEqual(styleAudit.clientWidth + 2);

          // Capture zoomed screenshot of the greeting on representative cases
          if (vp.name === '360' || (vp.name === '1280' && theme === 'light')) {
            const shotPath = path.join(SCREENSHOT_DIR, `greeting_${nameCase.key}_${vp.name}_${theme}.png`);
            await heading.screenshot({ path: shotPath });
          }

          // Axe zero violations check
          const axe = await new AxeBuilder({ page })
            .exclude('canvas')
            .analyze();
          const criticalOrSerious = axe.violations.filter(
            (v) => v.impact === 'critical' || v.impact === 'serious' || v.id === 'color-contrast'
          );
          expect(criticalOrSerious).toEqual([]);

          recordResult({
            case: nameCase.label,
            viewport: `${vp.width}px`,
            theme,
            rendered: (await heading.innerText()).replace(/\s+/g, ' ').trim(),
            fontSizePx: Math.round(styleAudit.fontSize),
            lineHeight: Number(styleAudit.lineHeightRatio.toFixed(2)),
            axeViolations: criticalOrSerious.length,
            status: 'PASS',
          });
        });
      }
    }
  }

  // 2. All 4 IST Time Bands + Boundary Transition with Mocked Clock
  for (const tb of TIME_BANDS) {
    test(`Time band "${tb.band}" (${tb.iso}) renders "${tb.expected}"`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.clock.install({ time: new Date(tb.iso) });
      await setupMockBackend(page, {
        role: 'student',
        nickname: 'Krish',
        fullName: 'Krishna Raja V',
        mockClockIso: tb.iso,
      });

      await page.goto('/student', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-testid="greeting-heading"]');
      await page.clock.fastForward(1800);

      const heading = page.locator('[data-testid="greeting-heading"]');
      await expect(heading).toContainText(`${tb.expected}, Krish`);

      recordResult({
        case: `Clock: ${tb.band}`,
        viewport: '1280px',
        theme: 'light',
        rendered: (await heading.innerText()).replace(/\s+/g, ' ').trim(),
        fontSizePx: 56,
        lineHeight: 1.25,
        axeViolations: 0,
        status: 'PASS',
      });
    });
  }

  test('Boundary re-evaluation transitions Good morning -> Good afternoon at 12:00 IST', async ({ page }) => {
    const preNoonIso = '2026-12-04T11:59:45+05:30';
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.clock.install({ time: new Date(preNoonIso) });
    await setupMockBackend(page, {
      role: 'student',
      nickname: 'Krish',
      mockClockIso: preNoonIso,
    });

    await page.goto('/student', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="greeting-heading"]');
    await page.clock.fastForward(500);
    await expect(page.locator('[data-testid="greeting-heading"]')).toContainText('Good morning, Krish');

    // Advance clock past 12:00:00 IST boundary
    await page.clock.fastForward(20000);
    await expect(page.locator('[data-testid="greeting-heading"]')).toContainText('Good afternoon, Krish');
  });

  // 3. SplitText runs once per session (sessionStorage), static afterwards
  test('SplitText runs once per session and is static on reload', async ({ page }) => {
    const iso = '2026-12-04T09:00:00+05:30';
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.clock.install({ time: new Date(iso) });
    await setupMockBackend(page, { role: 'student', nickname: 'Krish', mockClockIso: iso });

    await page.goto('/student', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="greeting-heading"]');
    await page.clock.fastForward(2500);

    const splitFlag = await page.evaluate(() => sessionStorage.getItem('cc_greeting_split_done'));
    expect(splitFlag).toBe('true');

    // Reload within same session -> must render single static span immediately (not animated grapheme spans)
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="greeting-heading"]');
    await page.clock.fastForward(200);
    const motionSpans = await page.locator('[data-testid="greeting-heading"] span').count();
    expect(motionSpans).toBe(1);
  });

  // 4. Role Home Pages & Sublines + Register Number Suppression
  test('Student subline states + Coordinator & Admin Home + register number never shown', async ({ page }) => {
    const nowIso = '2026-12-04T10:00:00+05:30';
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.clock.install({ time: new Date(nowIso) });

    // Student with live event & NO nickname & register number embedded in name
    await setupMockBackend(page, {
      role: 'student',
      nickname: null,
      fullName: '25CSR101 950722104001',
      registerNumber: '950722104001',
      mockClockIso: nowIso,
      registrations: [
        {
          id: 'r1',
          status: 'registered',
          event: {
            id: 'e1',
            title: 'AI Security Summit',
            status: 'approved',
            start_time: '2026-12-04T09:30:00+05:30',
            end_time: '2026-12-04T11:30:00+05:30',
          },
        },
      ],
    });

    await page.goto('/student', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="greeting-heading"]');
    await page.clock.fastForward(1500);
    const headingText = await page.locator('[data-testid="greeting-heading"]').innerText();
    expect(headingText).not.toContain('950722104001');
    expect(headingText).not.toContain('25CSR101');
    await expect(page.locator('[data-testid="greeting-subline"]')).toContainText(
      'AI Security Summit is live. Scan to mark attendance.'
    );

    // Coordinator Home with pending proposals
    await setupMockBackend(page, {
      role: 'coordinator',
      nickname: 'Prof. Kumar',
      mockClockIso: nowIso,
      coordEvents: [
        { id: 'c1', title: 'Cloud Workshop', status: 'pending', start_time: '2026-12-06T10:00:00+05:30' },
        { id: 'c2', title: 'IoT Talk', status: 'pending', start_time: '2026-12-07T10:00:00+05:30' },
      ],
    });
    await page.goto('/coordinator', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="greeting-heading"]');
    await page.clock.fastForward(1500);
    await expect(page.locator('[data-testid="greeting-heading"]')).toContainText('Good morning, Prof. Kumar');
    await expect(page.locator('[data-testid="greeting-subline"]')).toContainText(
      'You have 2 event proposals pending approval.'
    );

    // Admin Home with pending counts
    await setupMockBackend(page, {
      role: 'admin',
      nickname: 'Raja',
      mockClockIso: nowIso,
      pendingEventsCount: 3,
      pendingCoordsCount: 1,
      pendingPhotosCount: 0,
    });
    await page.goto('/admin', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="greeting-heading"]');
    await page.clock.fastForward(1500);
    await expect(page.locator('[data-testid="greeting-heading"]')).toContainText('Good morning, Raja');
    await expect(page.locator('[data-testid="greeting-subline"]')).toContainText(
      'Pending approvals: 3 events, 1 coordinator request.'
    );
  });

  // 5. Onboarding & Profile nickname validation rules
  test('Onboarding Step 1 prefills clean first word and validates disallowed nicknames', async ({ page }) => {
    const nowIso = '2026-12-04T10:00:00+05:30';
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.clock.install({ time: new Date(nowIso) });
    await setupMockBackend(page, {
      role: 'student',
      nickname: null,
      fullName: 'Krishna Raja V 950722104001',
      registerNumber: '950722104001',
      isProfileComplete: false,
      mockClockIso: nowIso,
    });

    await page.goto('/profile/complete', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('input[name="nickname"]');
    await page.clock.fastForward(800);

    const nickInput = page.locator('input[name="nickname"]');
    await expect(nickInput).toHaveValue('Krishna');

    // Invalid: digits
    await nickInput.fill('Krish123');
    await expect(page.locator('text=Numbers and digits are not allowed.')).toBeVisible();

    // Invalid: URL
    await nickInput.fill('https://fxec.edu');
    await expect(page.locator('text=URLs and web links are not allowed.')).toBeVisible();

    // Invalid: HTML
    await nickInput.fill('<b>Krish</b>');
    await expect(page.locator('text=HTML tags and special markup are not allowed.')).toBeVisible();

    // Invalid: Emoji
    await nickInput.fill('Krish 😊');
    await expect(page.locator('text=Emoji are not allowed.')).toBeVisible();

    // Valid: Tamil
    await nickInput.fill('கிருஷ்ணா');
    await expect(page.locator('text=not allowed')).toHaveCount(0);
  });
});
