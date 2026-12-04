/**
 * Campus Connect — FXEC Autonomous Event Management System
 * Shared server-time offset & Asia/Kolkata timezone helpers.
 * Ensures countdowns and <Greeting /> use the exact same corrected clock.
 */

import { useState, useEffect } from 'react';

export const IST_TIMEZONE = 'Asia/Kolkata';

let cachedOffsetMs = 0;
let hasSynced = false;
let syncPromise = null;
const listeners = new Set();

function notifyListeners() {
  for (const fn of listeners) {
    try {
      fn(cachedOffsetMs);
    } catch {
      // ignore subscriber errors
    }
  }
}

export async function syncServerTimeOffset(force = false) {
  if (typeof window === 'undefined') return 0;
  if (hasSynced && !force) return cachedOffsetMs;
  if (syncPromise && !force) return syncPromise;

  syncPromise = fetch(window.location.origin, { method: 'HEAD', cache: 'no-store' })
    .then((res) => {
      const dateHeader = res.headers.get('date');
      if (dateHeader) {
        const serverTime = new Date(dateHeader).getTime();
        if (!Number.isNaN(serverTime)) {
          cachedOffsetMs = serverTime - Date.now();
          hasSynced = true;
          notifyListeners();
        }
      }
      return cachedOffsetMs;
    })
    .catch(() => cachedOffsetMs)
    .finally(() => {
      syncPromise = null;
    });

  return syncPromise;
}

export function getServerNowMs(offsetMs = cachedOffsetMs) {
  return Date.now() + offsetMs;
}

/**
 * React hook returning the shared server-time offset in milliseconds.
 */
export function useServerTimeOffset() {
  const [offsetMs, setOffsetMs] = useState(cachedOffsetMs);

  useEffect(() => {
    let active = true;
    const listener = (nextOffset) => {
      if (active) setOffsetMs(nextOffset);
    };
    listeners.add(listener);

    syncServerTimeOffset();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncServerTimeOffset(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      listeners.delete(listener);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return offsetMs;
}

/**
 * Returns { year, month, day, hour, minute, second } in Asia/Kolkata for a timestamp.
 */
export function getKolkataTimeParts(timestampMs = Date.now()) {
  const date = new Date(timestampMs);
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = {};
  for (const p of formatter.formatToParts(date)) {
    if (p.type !== 'literal') {
      parts[p.type] = parseInt(p.value, 10);
    }
  }

  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: (parts.hour ?? 0) % 24,
    minute: parts.minute ?? 0,
    second: parts.second ?? 0,
  };
}

/**
 * Returns IST calendar day serial number (UTC epoch days shifted to IST date) for exact day diffs.
 */
export function getKolkataDayNumber(timestampMs) {
  const { year, month, day } = getKolkataTimeParts(timestampMs);
  return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
}

/**
 * Formats a timestamp/date string in Asia/Kolkata (e.g. "2:30 PM").
 */
export function formatTimeIST(dateInput) {
  if (!dateInput) return '';
  return new Date(dateInput).toLocaleTimeString('en-IN', {
    timeZone: IST_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}
