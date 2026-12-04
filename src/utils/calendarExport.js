/**
 * Campus Connect — FXEC Autonomous Event Management System
 * Calendar Export, ICS Generation, Google Calendar Links & Asia/Kolkata Date Helpers (S-CAL).
 */

import { format } from 'date-fns';
import { IST_TIMEZONE } from './serverTime';

const DEFAULT_SITE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SITE_URL) ||
  'https://campus-connect-fxec.vercel.app';

/**
 * Formats a Date/ISO input into compact UTC iCalendar timestamp: YYYYMMDDTHHMMSSZ
 */
export function formatUtcCalendarTimestamp(dateInput) {
  const dt = new Date(dateInput);
  if (Number.isNaN(dt.getTime())) {
    throw new Error('Invalid date provided for calendar export.');
  }
  const iso = dt.toISOString(); // 2026-12-04T09:30:00.000Z
  return iso.replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Escapes text fields per RFC 5545 Section 3.3.11 (TEXT)
 */
export function escapeIcsText(value = '') {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * Resolves the canonical event URL for calendar descriptions.
 */
export function getEventShareUrl(eventId, siteUrl = DEFAULT_SITE_URL) {
  const base = String(siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');
  return `${base}/events/${eventId}`;
}

/**
 * Builds a pre-filled Google Calendar TEMPLATE URL (zero external API required).
 */
export function buildGoogleCalendarUrl(event, siteUrl = DEFAULT_SITE_URL) {
  if (!event?.start_time) return '';
  const startMs = new Date(event.start_time).getTime();
  const endMs = event.end_time ? new Date(event.end_time).getTime() : startMs + 2 * 3600000;

  const dates = `${formatUtcCalendarTimestamp(startMs)}/${formatUtcCalendarTimestamp(endMs)}`;
  const venueParts = [
    event.venue_name || event.venues?.name || event.custom_venue || 'FXEC Campus',
    event.venue_building || event.venues?.building || '',
  ].filter(Boolean);
  const location = `${venueParts.join(', ')}, Francis Xavier Engineering College, Tirunelveli`;

  const eventUrl = getEventShareUrl(event.id, siteUrl);
  const descLines = [
    event.description || '',
    event.speaker_name
      ? `Speaker: ${event.speaker_name}${event.speaker_company ? ` (${event.speaker_company})` : ''}`
      : '',
    `Event details: ${eventUrl}`,
  ].filter(Boolean);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title || 'FXEC Campus Connect Event',
    dates,
    location,
    details: descLines.join('\n\n'),
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Generates RFC 5545 compliant .ics file content with UTC times, UID, and 24h + 1h VALARMs.
 */
export function buildIcsContent(event, siteUrl = DEFAULT_SITE_URL) {
  if (!event?.start_time) {
    throw new Error('Event start time is required for .ics generation.');
  }

  const startMs = new Date(event.start_time).getTime();
  const endMs = event.end_time ? new Date(event.end_time).getTime() : startMs + 2 * 3600000;
  const dtStart = formatUtcCalendarTimestamp(startMs);
  const dtEnd = formatUtcCalendarTimestamp(endMs);
  const dtStamp = formatUtcCalendarTimestamp(Date.now());

  const uid = `event-${event.id || 'session'}@campus-connect-fxec`;
  const eventUrl = getEventShareUrl(event.id, siteUrl);

  const venueParts = [
    event.venue_name || event.venues?.name || event.custom_venue || 'FXEC Campus',
    event.venue_building || event.venues?.building || '',
  ].filter(Boolean);
  const location = `${venueParts.join(', ')}, Francis Xavier Engineering College`;

  const descParts = [
    event.description || 'Institutional Event — Campus Connect FXEC',
    event.speaker_name
      ? `Speaker: ${event.speaker_name}${event.speaker_company ? ` (${event.speaker_company})` : ''}`
      : '',
    `View event: ${eventUrl}`,
  ].filter(Boolean);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FXEC Campus Connect//Event Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(event.title || 'FXEC Event')}`,
    `DESCRIPTION:${escapeIcsText(descParts.join('\n\n'))}`,
    `LOCATION:${escapeIcsText(location)}`,
    `URL:${eventUrl}`,
    'STATUS:CONFIRMED',
    'BEGIN:VALARM',
    'TRIGGER:-PT24H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`Reminder (24h): ${event.title || 'FXEC Event'}`)}`,
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:-PT1H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`Reminder (1h): ${event.title || 'FXEC Event'}`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n') + '\r\n';
}

/**
 * Downloads an .ics file in the browser for the given event.
 */
export function downloadEventIcs(event, siteUrl = DEFAULT_SITE_URL) {
  const content = buildIcsContent(event, siteUrl);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const slug = String(event?.title || 'fxec-event')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 48);

  const link = document.createElement('a');
  link.href = url;
  link.download = `${slug || 'fxec-event'}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Formats any timestamp/Date into an Asia/Kolkata 'YYYY-MM-DD' day key.
 */
export function toIstDayKey(dateInput) {
  const dt = new Date(dateInput);
  if (Number.isNaN(dt.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(dt);
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  return `${map.year}-${map.month}-${map.day}`;
}

/**
 * Converts a YYYY-MM-DD string to a noon local Date anchored for DayPicker display.
 */
export function dayKeyToDate(dayKey) {
  if (!dayKey) return new Date();
  const [y, m, d] = dayKey.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

/**
 * Returns every IST day key ('YYYY-MM-DD') covered by an event from start_time to end_time.
 * Ensures multi-day and midnight-crossing events appear on every day they span in Asia/Kolkata.
 */
export function getEventIstDayKeys(startTime, endTime) {
  if (!startTime) return [];
  const startKey = toIstDayKey(startTime);
  if (!startKey) return [];

  const endMs = endTime ? new Date(endTime).getTime() : new Date(startTime).getTime();
  // Subtract 1ms if event ends at exact 00:00:00 IST unless start==end
  const adjustedEndMs =
    endMs > new Date(startTime).getTime() ? endMs - 1 : endMs;
  const endKey = toIstDayKey(adjustedEndMs) || startKey;

  const keys = [];
  let cursor = dayKeyToDate(startKey);
  const endDate = dayKeyToDate(endKey);
  let guard = 0;

  while (cursor <= endDate && guard < 62) {
    keys.push(format(cursor, 'yyyy-MM-dd'));
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1, 12, 0, 0);
    guard++;
  }

  return keys.length > 0 ? keys : [startKey];
}

export function formatIstTimeRange(startTime, endTime) {
  if (!startTime) return '';
  const opts = {
    timeZone: IST_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  };
  const startStr = new Date(startTime).toLocaleTimeString('en-IN', opts);
  if (!endTime) return `${startStr} IST`;
  const endStr = new Date(endTime).toLocaleTimeString('en-IN', opts);
  return `${startStr} – ${endStr} IST`;
}

export function formatIstFullDate(dateInput) {
  if (!dateInput) return '';
  return new Date(dateInput).toLocaleDateString('en-IN', {
    timeZone: IST_TIMEZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function computeAcademicYear(dateInput, startMonth = 6) {
  const key = toIstDayKey(dateInput);
  if (!key) return 'Current';
  const [yStr, mStr] = key.split('-');
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10);
  const startYear = m >= startMonth ? y : y - 1;
  const endShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endShort}`;
}
