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
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
};

const ALL_VIEWPORTS = [
  { name: '360x640', width: 360, height: 640 },
  { name: '360x800', width: 360, height: 800 },
  { name: '390x844', width: 390, height: 844 },
  { name: '412x915', width: 412, height: 915 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '1280x720', width: 1280, height: 720 },
  { name: '1920x1080', width: 1920, height: 1080 },
];

const ROLE_ROUTES = {
  public: [
    '/',
    '/events',
    '/events/evt-1',
    '/gallery',
    '/verify',
    '/verify/AB12-CD34-EF56',
    '/login',
    '/login/student',
    '/login/coordinator',
    '/login/admin',
    '/privacy',
    '/terms',
    '/contact',
    '/help',
    '/auth/error',
    '/403',
    '/not-found-check',
  ],
  student: [
    '/student',
    '/student/events',
    '/student/events/evt-1',
    '/student/scan',
    '/student/attendance',
    '/student/feedback',
    '/student/points',
    '/student/certificates',
    '/student/passport',
    '/profile',
    '/profile/complete',
    '/coordinator/request',
    '/speakers/spk-1',
  ],
  coordinator: [
    '/coordinator',
    '/coordinator/sessions',
    '/coordinator/events/new',
    '/coordinator/events/evt-1/edit',
    '/coordinator/events/evt-1/attendees',
    '/coordinator/events/evt-1/attendance',
    '/coordinator/events/evt-1/live',
    '/coordinator/attendance',
    '/coordinator/materials',
    '/coordinator/rewards',
    '/events/evt-1/attendance',
    '/profile',
  ],
  admin: [
    '/admin',
    '/admin/analytics',
    '/admin/users',
    '/admin/requests',
    '/admin/events',
    '/admin/venues',
    '/admin/gallery',
    '/admin/feedback',
    '/admin/logs',
    '/admin/settings',
    '/profile',
  ],
};

// Focused routes for secondary browser engines & device emulators so CI stays fast
const CORE_SMOKE_BY_ROLE = {
  public: ['/', '/events', '/gallery', '/verify', '/login'],
  student: ['/student', '/student/events/evt-1', '/student/points', '/student/certificates', '/profile'],
  coordinator: ['/coordinator', '/coordinator/events/new', '/coordinator/attendance'],
  admin: ['/admin', '/admin/gallery', '/admin/users', '/admin/events', '/admin/logs'],
};

const SVG_DATA_URI =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450"><rect width="800" height="450" fill="#14529E"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#FFFFFF" font-size="32" font-family="sans-serif">FXEC Campus Moment</text></svg>'
  );

function buildMockData(role) {
  const userId =
    role === 'admin'
      ? '00000000-0000-0000-0000-000000000101'
      : role === 'coordinator'
      ? '00000000-0000-0000-0000-000000000303'
      : '00000000-0000-0000-0000-000000000202';

  const email =
    role === 'admin'
      ? 'v.rajavenkatesh17@gmail.com'
      : role === 'coordinator'
      ? '4tman.36@gmail.com'
      : '950722104001@francisxavier.ac.in';

  const futureStart = new Date(Date.now() + 5 * 86400000).toISOString();
  const futureEnd = new Date(Date.now() + 5 * 86400000 + 7200000).toISOString();
  const pastStart = new Date(Date.now() - 10 * 86400000).toISOString();
  const pastEnd = new Date(Date.now() - 10 * 86400000 + 7200000).toISOString();

  const dept = { id: 'dept-1', code: 'CSE', name: 'Computer Science and Engineering' };
  const venue = { id: 'venue-1', name: 'APJ Kalam Auditorium', capacity: 250, building: 'Main Block', is_active: true };
  const speaker = {
    id: 'spk-1',
    name: 'Dr. Sundar Ramanathan',
    designation: 'Principal Cloud Architect',
    company: 'Zoho Corp',
    bio: '15+ years leading cloud architecture and scalable AI systems across enterprise deployments.',
    linkedin_url: 'https://linkedin.com/in/sundar-ramanathan',
    photo_url: SVG_DATA_URI,
    speaker_consent: true,
  };

  const eventObj = {
    id: 'evt-1',
    title: 'Distributed Cloud & Autonomous Systems Summit',
    description: 'Deep-dive institutional engineering workshop on resilient distributed systems and edge AI.',
    event_type: 'workshop',
    status: 'approved',
    start_time: futureStart,
    end_time: futureEnd,
    registration_deadline: new Date(Date.now() + 3 * 86400000).toISOString(),
    seat_capacity: 250,
    registered_count: 112,
    attended_count: 0,
    venue_id: 'venue-1',
    venues: venue,
    custom_venue: null,
    is_all_departments: true,
    poster_url: SVG_DATA_URI,
    speaker_id: 'spk-1',
    speakers: speaker,
    speaker_name: speaker.name,
    speaker_designation: speaker.designation,
    speaker_company: speaker.company,
    coordinator_id: '00000000-0000-0000-0000-000000000303',
    event_departments: [{ department_id: 'dept-1', departments: dept }],
    public_summary: 'Key architectural takeaways shared with 112 engineering participants.',
  };

  const pastEventObj = {
    ...eventObj,
    id: 'evt-past-1',
    title: 'Industry DevSecOps Masterclass',
    status: 'completed',
    start_time: pastStart,
    end_time: pastEnd,
    attended_count: 96,
  };

  return { userId, email, dept, venue, speaker, eventObj, pastEventObj, futureStart, futureEnd, pastStart, pastEnd };
}

function makeMockJwt(userId, email) {
  const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({
    sub: userId,
    aud: 'authenticated',
    role: 'authenticated',
    email,
    iat: now,
    exp: now + 86400,
  })}.mock-signature`;
}

async function setupMockEnvironment(page, { role = 'public', theme = 'light' } = {}) {
  const { userId, email, dept, venue, speaker, eventObj, pastEventObj, futureStart, futureEnd, pastStart, pastEnd } = buildMockData(role);

  const mockSession = {
    access_token: makeMockJwt(userId, email),
    refresh_token: 'mock-refresh-token',
    expires_at: Math.floor(Date.now() / 1000) + 86400,
    expires_in: 86400,
    token_type: 'bearer',
    user: {
      id: userId,
      aud: 'authenticated',
      role: 'authenticated',
      email,
      user_metadata: { full_name: 'Krishna Raja V' },
    },
  };

  await page.addInitScript(({ role, theme, mockSession }) => {
    window.localStorage.setItem('campus_connect_theme', theme);
    window.localStorage.setItem('cc_theme', theme);
    window.sessionStorage.setItem('cc_preloader_seen', '1');
    window.sessionStorage.setItem('cc_greeting_animated_v1', '1');
    if (role !== 'public') {
      window.localStorage.setItem('cc-fxec-auth', JSON.stringify(mockSession));
    } else {
      window.localStorage.removeItem('cc-fxec-auth');
    }
    const applyTheme = () => {
      if (!document.documentElement) return;
      if (theme === 'dark') {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
      } else {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
      }
    };
    applyTheme();
    window.addEventListener('DOMContentLoaded', applyTheme);
  }, { role, theme, mockSession });

  await page.route('**/*', async (route) => {
    const req = route.request();
    const url = req.url();
    const corsHeaders = {
      'access-control-allow-origin': '*',
      'access-control-expose-headers': 'content-range',
    };

    if (req.method() === 'HEAD' && url.startsWith('http://localhost:4173')) {
      return route.fulfill({
        status: 200,
        headers: { Date: new Date('2026-12-05T10:00:00+05:30').toUTCString() },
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

    if (req.method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: corsHeaders, body: '' });
    }

    if (url.includes('/auth/v1/token')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify(mockSession),
      });
    }

    if (url.includes('/auth/v1/user')) {
      if (role === 'public') {
        return route.fulfill({ status: 401, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify({ message: 'Not authenticated' }) });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify({ id: userId, aud: 'authenticated', role: 'authenticated', email }),
      });
    }

    const isSingle = req.headers().accept?.includes('vnd.pgrst.object');

    if (url.includes('/rest/v1/profiles')) {
      const profile = {
        id: userId,
        email,
        name: 'Krishna Raja V',
        nickname: 'Krish',
        role: role === 'public' ? 'student' : role,
        department_id: dept.id,
        departments: dept,
        year: 3,
        register_number: '950722104001',
        is_active: true,
        is_profile_complete: true,
      };
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { ...corsHeaders, 'content-range': '0-0/1' },
        body: JSON.stringify(isSingle ? profile : [profile]),
      });
    }

    if (url.includes('/rest/v1/rpc/public_app_settings') || url.includes('/rest/v1/app_settings')) {
      const settings = [
        { key: 'support_email', value: 'principal@francisxavier.ac.in' },
        { key: 'support_phone', value: '0462-2502283' },
        { key: 'college_address', value: 'Francis Xavier Engineering College, 103/G2, Bypass Road, Vannarpettai, Tirunelveli - 627003, Tamil Nadu, India' },
        { key: 'maintenance_mode', value: 'false' },
        { key: 'academic_year_start_month', value: '6' },
      ];
      return route.fulfill({ status: 200, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify(settings) });
    }

    if (url.includes('/rest/v1/rpc/public_upcoming_events')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify([{ ...eventObj, venue_name: venue.name, total_count: 1 }]),
      });
    }

    if (url.includes('/rest/v1/rpc/public_past_events')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify([{ ...pastEventObj, venue_name: venue.name, first_photo_url: SVG_DATA_URI, total_count: 1 }]),
      });
    }

    if (url.includes('/rest/v1/rpc/public_event')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify(isSingle ? eventObj : [eventObj]),
      });
    }

    if (url.includes('/rest/v1/rpc/public_gallery_periods')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify([{ period: '2026-27', photo_count: 4 }]),
      });
    }

    if (url.includes('/rest/v1/rpc/public_gallery_carousel') || url.includes('/rest/v1/rpc/public_gallery')) {
      const photos = [
        { id: 'ph-1', event_id: 'evt-1', event_title: eventObj.title, caption: 'Keynote Q&A', storage_path: SVG_DATA_URI, url: SVG_DATA_URI, photo_date: '2026-12-01', featured: true, total_count: 2 },
        { id: 'ph-2', event_id: 'evt-past-1', event_title: pastEventObj.title, caption: 'Workshop Demo', storage_path: SVG_DATA_URI, url: SVG_DATA_URI, photo_date: '2026-11-18', featured: false, total_count: 2 },
      ];
      return route.fulfill({ status: 200, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify(photos) });
    }

    if (url.includes('/rest/v1/rpc/verify_certificate')) {
      const payload = {
        valid: true,
        student_name: 'Krishna Raja V',
        register_number: '950722104001',
        event_title: pastEventObj.title,
        event_date: pastStart,
        speaker_name: speaker.name,
        speaker_company: speaker.company,
        issued_at: pastEnd,
        certificate_code: 'AB12CD34EF56',
      };
      return route.fulfill({ status: 200, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify(isSingle ? payload : [payload]) });
    }

    if (url.includes('/rest/v1/rpc/calendar_range')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: corsHeaders,
        body: JSON.stringify([
          {
            id: eventObj.id,
            title: eventObj.title,
            start_time: futureStart,
            end_time: futureEnd,
            venue_name: venue.name,
            status: 'approved',
            my_status: role === 'student' ? 'registered' : 'coordinator',
            poster_url: SVG_DATA_URI,
            registered_count: 112,
            seat_capacity: 250,
          },
        ]),
      });
    }

    if (url.includes('/rest/v1/rpc/student_attended_history') || url.includes('/rest/v1/rpc/admin_gallery_storage_usage')) {
      const body = url.includes('storage_usage')
        ? { used_bytes: 12582912, limit_bytes: 1073741824, usage_pct: 1.2 }
        : [];
      return route.fulfill({ status: 200, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify(body) });
    }

    if (url.includes('/rest/v1/departments')) {
      return route.fulfill({ status: 200, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify([dept, { id: 'dept-2', code: 'ECE', name: 'Electronics and Communication' }]) });
    }

    if (url.includes('/rest/v1/venues')) {
      return route.fulfill({ status: 200, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify([venue]) });
    }

    if (url.includes('/rest/v1/speakers')) {
      return route.fulfill({ status: 200, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify(isSingle ? speaker : [speaker]) });
    }

    if (url.includes('/rest/v1/gallery_photos')) {
      const rows = [
        {
          id: 'gp-1',
          event_id: 'evt-1',
          caption: 'Keynote session opening',
          storage_path: SVG_DATA_URI,
          status: 'approved',
          featured: true,
          created_at: new Date().toISOString(),
          events: { title: eventObj.title },
          profiles: { name: 'Krish Coordinator' },
        },
        {
          id: 'gp-2',
          event_id: 'evt-1',
          caption: 'Student hackathon team showcase',
          storage_path: SVG_DATA_URI,
          status: 'pending',
          featured: false,
          created_at: new Date().toISOString(),
          events: { title: eventObj.title },
          profiles: { name: 'Krish Coordinator' },
        },
      ];
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { ...corsHeaders, 'content-range': '0-1/2' }, body: JSON.stringify(rows) });
    }

    if (url.includes('/rest/v1/events')) {
      const rows = [eventObj, pastEventObj];
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { ...corsHeaders, 'content-range': '0-1/2' },
        body: JSON.stringify(isSingle ? eventObj : rows),
      });
    }

    if (url.includes('/rest/v1/registrations')) {
      const rows = [
        {
          id: 'reg-1',
          event_id: 'evt-1',
          student_id: userId,
          status: 'registered',
          waitlist_position: null,
          created_at: new Date().toISOString(),
          events: eventObj,
          profiles: { name: 'Krishna Raja V', register_number: '950722104001', email },
        },
      ];
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { ...corsHeaders, 'content-range': '0-0/1' }, body: JSON.stringify(isSingle ? rows[0] : rows) });
    }

    if (url.includes('/rest/v1/certificates')) {
      const rows = [
        {
          id: 'cert-1',
          certificate_code: 'AB12CD34EF56',
          issued_at: pastEnd,
          events: pastEventObj,
          profiles: { name: 'Krishna Raja V', register_number: '950722104001' },
        },
      ];
      return route.fulfill({ status: 200, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify(rows) });
    }

    if (url.includes('/rest/v1/admin_audit_logs')) {
      const rows = [
        {
          id: 'log-1',
          action: 'EVENT_APPROVED',
          target_type: 'event',
          target_id: 'evt-1',
          details: { title: eventObj.title },
          created_at: new Date().toISOString(),
          profiles: { name: 'Admin FXEC', email },
        },
      ];
      return route.fulfill({ status: 200, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify(rows) });
    }

    if (url.includes('/rest/v1/')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { ...corsHeaders, 'content-range': '0-0/0' },
        body: JSON.stringify(isSingle ? {} : []),
      });
    }

    return route.fulfill({ status: 200, contentType: 'application/json', headers: corsHeaders, body: JSON.stringify([]) });
  });
}

async function navigateSpa(page, routePath) {
  await page.goto(`http://localhost:4173${routePath}`, { waitUntil: 'domcontentloaded' });

  await page.waitForFunction(() => {
    const loaders = document.querySelectorAll('[role="status"]');
    for (const el of loaders) {
      if (/verifying|loading/i.test(el.textContent || '')) return false;
    }
    return Boolean(document.querySelector('h1, main, form')) && !document.body.innerText.includes('Verifying institutional credentials');
  }, { timeout: 5000 }).catch(() => {});

  await page.waitForTimeout(450);

  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
}

async function runDomLayoutGuards(page) {
  return page.evaluate(() => {
    const issues = [];
    const vw = window.innerWidth;
    const styleCache = new WeakMap();
    const rectCache = new WeakMap();
    const hiddenCache = new WeakMap();
    const scrollCache = new WeakMap();

    const getSt = (el) => {
      let s = styleCache.get(el);
      if (!s) {
        s = getComputedStyle(el);
        styleCache.set(el, s);
      }
      return s;
    };
    const getRect = (el) => {
      let r = rectCache.get(el);
      if (!r) {
        r = el.getBoundingClientRect();
        rectCache.set(el, r);
      }
      return r;
    };

    // (a) Horizontal overflow check
    if (document.documentElement.scrollWidth > vw + 1) {
      issues.push({
        check: 'overflow',
        detail: `documentElement.scrollWidth (${document.documentElement.scrollWidth}) > innerWidth (${vw})`,
      });
    }

    const isHiddenAncestor = (el) => {
      if (!el || el === document.body || el === document.documentElement) return false;
      if (hiddenCache.has(el)) return hiddenCache.get(el);
      let hidden = false;
      if (
        el.getAttribute?.('aria-hidden') === 'true' ||
        el.hasAttribute?.('data-overlay') ||
        el.classList?.contains('sr-only') ||
        el.classList?.contains('code-slots__sr')
      ) {
        hidden = true;
      } else {
        const st = getSt(el);
        if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) <= 0.01) {
          hidden = true;
        } else {
          const r = getRect(el);
          if (r.width <= 2 && r.height <= 2 && st.overflow === 'hidden') {
            hidden = true;
          } else {
            hidden = isHiddenAncestor(el.parentElement);
          }
        }
      }
      hiddenCache.set(el, hidden);
      return hidden;
    };

    const isInScrollContainer = (el) => {
      const parent = el?.parentElement;
      if (!parent || parent === document.body || parent === document.documentElement) return false;
      if (scrollCache.has(parent)) return scrollCache.get(parent);
      let inScroll = false;
      if (parent.getAttribute?.('data-scroll-container') === 'true') {
        inScroll = true;
      } else {
        const st = getSt(parent);
        if (st.overflowX === 'auto' || st.overflowX === 'scroll') {
          const r = getRect(parent);
          if (r.right <= vw + 2 && r.left >= -2) inScroll = true;
        }
        if (!inScroll) inScroll = isInScrollContainer(parent);
      }
      scrollCache.set(parent, inScroll);
      return inScroll;
    };

    const isVisibleElement = (el) => {
      const r = getRect(el);
      if (r.width <= 0.5 || r.height <= 0.5) return false;
      return !isHiddenAncestor(el);
    };

    // Element right/left edge overflow check + (c) clipped-text check
    const allElements = Array.from(document.querySelectorAll('body *'));
    const textLeaves = [];

    for (const el of allElements) {
      const tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'SVG' || tag === 'PATH' || tag === 'CANVAS' || tag === 'OPTION') continue;
      if (!isVisibleElement(el)) continue;

      const r = getRect(el);
      const st = getSt(el);

      if (!isInScrollContainer(el) && st.position !== 'fixed') {
        if (r.right > vw + 2 || r.left < -2) {
          issues.push({
            check: 'overflow-element',
            detail: `<${tag.toLowerCase()}> "${(el.textContent || '').trim().slice(0, 32)}" box [${Math.round(r.left)}..${Math.round(r.right)}] outside [0..${vw}]`,
          });
        }
      }

      const hasDirectText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
      if (hasDirectText) {
        // (c) Clipped-text detector
        const clipsX = st.overflow === 'hidden' || st.overflowX === 'hidden';
        if (
          clipsX &&
          tag !== 'INPUT' &&
          tag !== 'TEXTAREA' &&
          st.textOverflow !== 'ellipsis' &&
          !el.hasAttribute('title') &&
          !el.closest('[data-scroll-container="true"]') &&
          el.scrollWidth > el.clientWidth + 2
        ) {
          issues.push({
            check: 'clipped-text',
            detail: `<${tag.toLowerCase()}> "${el.textContent.trim().slice(0, 35)}" scrollWidth=${el.scrollWidth} > clientWidth=${el.clientWidth} without ellipsis/title`,
          });
        }

        if (tag !== 'TEXTAREA' && (!isInScrollContainer(el) || (r.right >= 0 && r.left <= vw))) {
          textLeaves.push({ el, r, text: el.textContent.trim().slice(0, 30) });
        }
      }
    }

    // (b) Text overlap detector (leaf text elements intersecting by > 4px^2)
    for (let i = 0; i < textLeaves.length; i++) {
      const A = textLeaves[i];
      for (let j = i + 1; j < textLeaves.length; j++) {
        const B = textLeaves[j];
        if (A.r.bottom <= B.r.top || B.r.bottom <= A.r.top || A.r.right <= B.r.left || B.r.right <= A.r.left) continue;
        if (A.el.contains(B.el) || B.el.contains(A.el)) continue;
        const ix = Math.min(A.r.right, B.r.right) - Math.max(A.r.left, B.r.left);
        const iy = Math.min(A.r.bottom, B.r.bottom) - Math.max(A.r.top, B.r.top);
        if (ix * iy > 4) {
          issues.push({
            check: 'text-overlap',
            detail: `"${A.text}" overlaps "${B.text}" by ${Math.round(ix * iy)}px^2`,
          });
          if (issues.length >= 20) break;
        }
      }
      if (issues.length >= 20) break;
    }

    // (e) Tap target >= 44x44px
    const interactiveSelector =
      'button, a[href], [role="button"], [role="radio"], [role="switch"], [role="checkbox"], [role="combobox"], input:not([type="hidden"]), select, textarea';
    const interactive = Array.from(document.querySelectorAll(interactiveSelector));
    for (const el of interactive) {
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
      if (!isVisibleElement(el)) continue;
      if (el.closest('.recharts-wrapper')) continue;
      if (el.tagName === 'A' && el.closest('p, li') && getSt(el).display === 'inline') continue;

      const r = getRect(el);
      if (r.width < 43.5 || r.height < 43.5) {
        const label = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || el.tagName).trim().slice(0, 35);
        issues.push({
          check: 'tap-target',
          detail: `<${el.tagName.toLowerCase()}> "${label}" size ${Math.round(r.width)}x${Math.round(r.height)} < 44x44`,
        });
      }
    }

    return issues;
  });
}

function sanitizeRouteName(route) {
  return route === '/' ? 'root' : route.replace(/^\/+/, '').replace(/[^a-zA-Z0-9-_]/g, '_');
}

// ---------------------------------------------------------------------------
// 1. Full Chromium Matrix: EVERY route x 3 roles + public x 2 themes x 8 viewports + 125% text scale
// ---------------------------------------------------------------------------
test.describe('Full Responsive Layout & Accessibility Matrix (Chromium)', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Full 8-viewport matrix runs on Chromium project');

  for (const role of ['public', 'student', 'coordinator', 'admin']) {
    const routesList = ROLE_ROUTES[role];
    const chunkSize = 6;
    const chunks = [];
    for (let i = 0; i < routesList.length; i += chunkSize) {
      chunks.push(routesList.slice(i, i + chunkSize));
    }

    for (const theme of ['light', 'dark']) {
      chunks.forEach((routeChunk, chunkIdx) => {
        test(`${role} portal (${theme}) batch ${chunkIdx + 1}/${chunks.length} passes all layout, overlap, clip, tap, axe & scale guards`, async ({ page }, testInfo) => {
          test.skip(testInfo.project.name !== 'chromium', 'Device projects run dedicated device emulation tests');

          await setupMockEnvironment(page, { role, theme });
          await page.goto(`http://localhost:4173${routeChunk[0]}`, { waitUntil: 'networkidle' });
          await page.waitForFunction(
            () => !document.body.innerText.includes('Verifying institutional credentials'),
            { timeout: 5000 }
          ).catch(() => {});

          const allFailures = [];

          for (const route of routeChunk) {
            await navigateSpa(page, route);

            for (const vp of ALL_VIEWPORTS) {
              await page.setViewportSize({ width: vp.width, height: vp.height });
              await page.evaluate(() => {
                document.documentElement.style.fontSize = '100%';
              });
              await page.evaluate(async () => {
                await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
              });
              const issues = await runDomLayoutGuards(page);
              for (const iss of issues) {
                allFailures.push(`${route} | ${vp.name} (${theme}) | ${iss.check}: ${iss.detail}`);
              }

              // (f) Screenshot baselines in light mode on mobile (390x844) and desktop (1280x720)
              if (process.env.SKIP_SCREENSHOTS !== '1' && theme === 'light' && (vp.name === '390x844' || vp.name === '1280x720')) {
                const snapName = `${role}_${sanitizeRouteName(route)}_${vp.name}.png`;
                await expect(page).toHaveScreenshot(snapName, {
                  fullPage: false,
                  mask: [page.locator('canvas')],
                  timeout: 15000,
                });
              }
            }

            // Text scale 125% and 150% checks on 360x800 mobile and 1280x720 desktop
            for (const scale of ['125%', '150%']) {
              for (const vp of [ALL_VIEWPORTS[1], ALL_VIEWPORTS[6]]) {
                await page.setViewportSize({ width: vp.width, height: vp.height });
                await page.evaluate((s) => {
                  document.documentElement.style.fontSize = s;
                }, scale);
                await page.evaluate(async () => {
                  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
                });
                const scaleIssues = await runDomLayoutGuards(page);
                for (const iss of scaleIssues) {
                  allFailures.push(`${route} | ${vp.name}@${scale} (${theme}) | ${iss.check}: ${iss.detail}`);
                }
              }
            }
            await page.evaluate(() => {
              document.documentElement.style.fontSize = '100%';
            });

            // (d) Axe-core WCAG AA check at mobile 390x844 & desktop 1280x720
            for (const vp of [ALL_VIEWPORTS[2], ALL_VIEWPORTS[6]]) {
              await page.setViewportSize({ width: vp.width, height: vp.height });
              await page.evaluate(async () => {
                await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
              });
              const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
              for (const v of axe.violations) {
                allFailures.push(
                  `${route} | ${vp.name} (${theme}) | axe:${v.id} (${v.impact}) | ${v.nodes[0]?.target?.join(' ')}`
                );
              }
            }
          }

          expect(allFailures, `Layout & accessibility failures:\n${allFailures.join('\n')}`).toEqual([]);
        });
      });
    }
  }
});

// ---------------------------------------------------------------------------
// 2. Cross-browser (Firefox, WebKit) & Emulated Devices (Pixel 7, iPhone 14, iPad, Galaxy S9)
// ---------------------------------------------------------------------------
test.describe('Cross-Browser & Device Emulation Layout Smoke', () => {
  test('core role routes pass layout, overlap, clip & tap guards on current browser/device', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name === 'chromium', 'Chromium runs the full matrix above');

    const { viewport, deviceScaleFactor, isMobile, hasTouch } = testInfo.project.use || {};
    const ctxOptions = {};
    if (viewport) ctxOptions.viewport = viewport;
    if (deviceScaleFactor) ctxOptions.deviceScaleFactor = deviceScaleFactor;
    if (typeof isMobile === 'boolean') ctxOptions.isMobile = isMobile;
    if (typeof hasTouch === 'boolean') ctxOptions.hasTouch = hasTouch;

    const failures = [];
    for (const role of ['public', 'student', 'coordinator', 'admin']) {
      const ctx = await browser.newContext(ctxOptions);
      const page = await ctx.newPage();
      await setupMockEnvironment(page, { role, theme: 'light' });
      const routes = CORE_SMOKE_BY_ROLE[role];
      await page.goto(`http://localhost:4173${routes[0]}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(300);

      for (const route of routes) {
        await navigateSpa(page, route);
        const issues = await runDomLayoutGuards(page);
        for (const iss of issues) {
          failures.push(`${testInfo.project.name} | ${role} ${route} | ${iss.check}: ${iss.detail}`);
        }
      }
      await ctx.close();
    }

    expect(failures, `Device/browser failures:\n${failures.join('\n')}`).toEqual([]);
  });
});
