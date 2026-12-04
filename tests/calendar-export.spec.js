import { test, expect } from '@playwright/test';
import {
  buildGoogleCalendarUrl,
  buildIcsContent,
  getEventIstDayKeys,
  toIstDayKey,
  computeAcademicYear,
} from '../src/utils/calendarExport.js';

test.describe('S-CAL Calendar Export & IST Day Span Unit Tests', () => {
  const sampleEvent = {
    id: '11111111-1111-1111-1111-111111111111',
    title: 'AI Systems; Workshop, Part 1',
    description: 'Deep dive into autonomous agents.\nBring laptops.',
    start_time: '2026-12-10T04:30:00Z', // 10:00 AM IST on 2026-12-10
    end_time: '2026-12-10T07:00:00Z',   // 12:30 PM IST on 2026-12-10
    venue_name: 'APJ Auditorium',
    venue_building: 'Main Block',
    speaker_name: 'Dr. Anand',
    speaker_company: 'FXEC',
  };

  test('buildGoogleCalendarUrl formats template, UTC dates, venue and link', () => {
    const urlStr = buildGoogleCalendarUrl(sampleEvent, 'https://campus-connect-fxec.vercel.app');
    const url = new URL(urlStr);

    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(url.searchParams.get('action')).toBe('TEMPLATE');
    expect(url.searchParams.get('text')).toBe('AI Systems; Workshop, Part 1');
    expect(url.searchParams.get('dates')).toBe('20261210T043000Z/20261210T070000Z');
    expect(url.searchParams.get('location')).toContain('APJ Auditorium, Main Block');
    expect(url.searchParams.get('details')).toContain(
      'https://campus-connect-fxec.vercel.app/events/11111111-1111-1111-1111-111111111111'
    );
  });

  test('buildIcsContent emits RFC 5545 VCALENDAR with UTC times, UID, and 24h + 1h VALARMs', () => {
    const ics = buildIcsContent(sampleEvent, 'https://campus-connect-fxec.vercel.app');

    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('VERSION:2.0\r\n');
    expect(ics).toContain('BEGIN:VEVENT\r\n');
    expect(ics).toContain('UID:event-11111111-1111-1111-1111-111111111111@campus-connect-fxec\r\n');
    expect(ics).toContain('DTSTART:20261210T043000Z\r\n');
    expect(ics).toContain('DTEND:20261210T070000Z\r\n');
    expect(ics).toContain('SUMMARY:AI Systems\\; Workshop\\, Part 1\r\n');
    expect(ics).toContain('TRIGGER:-PT24H\r\n');
    expect(ics).toContain('TRIGGER:-PT1H\r\n');
    expect(ics).toContain('END:VEVENT\r\n');
    expect(ics).toContain('END:VCALENDAR\r\n');
  });

  test('getEventIstDayKeys spans every IST day for multi-day and midnight-crossing events', () => {
    // 23:00 IST Dec 4 -> 02:00 IST Dec 5
    const midnightSpan = getEventIstDayKeys(
      '2026-12-04T23:00:00+05:30',
      '2026-12-05T02:00:00+05:30'
    );
    expect(midnightSpan).toEqual(['2026-12-04', '2026-12-05']);

    // Multi-day symposium Dec 10 to Dec 12 IST
    const multiDay = getEventIstDayKeys(
      '2026-12-10T09:00:00+05:30',
      '2026-12-12T17:00:00+05:30'
    );
    expect(multiDay).toEqual(['2026-12-10', '2026-12-11', '2026-12-12']);

    // Late UTC evening that is next morning in IST (19:30 UTC Dec 4 = 01:00 IST Dec 5)
    expect(toIstDayKey('2026-12-04T19:30:00Z')).toBe('2026-12-05');
  });

  test('computeAcademicYear uses June start month properly', () => {
    expect(computeAcademicYear('2026-06-15T10:00:00+05:30', 6)).toBe('2026-27');
    expect(computeAcademicYear('2027-03-10T10:00:00+05:30', 6)).toBe('2026-27');
  });
});
