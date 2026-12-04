/**
 * Campus Connect — FXEC Autonomous Event Management System
 * S-GREET: Time-aware Greeting + Nickname + Real-Data Subline.
 *
 * - Time bands in Asia/Kolkata using device time corrected by shared server-time offset:
 *   05:00-11:59 "Good morning"
 *   12:00-16:59 "Good afternoon"
 *   17:00-20:59 "Good evening"
 *   21:00-04:59 "Good night"
 * - Re-evaluates at each band boundary and on visibilitychange.
 * - Fraunces H1 in text-ink, clamp(32px, 5vw, 56px), line-height >= 1.2,
 *   padding-bottom 0.12em on spans, no overflow:hidden, no background-clip:text,
 *   wraps long names, SplitText once per session (sessionStorage), static afterwards.
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useReducedMotion } from 'motion/react';
import { useAuth } from '../../context/AuthContext';
import { supabase, isSupabaseConfigured } from '../../services/supabase';
import SplitText, { segmentGraphemes } from '../ui/SplitText/SplitText';
import { getGreetingDisplayName } from '../../utils/nickname';
import {
  useServerTimeOffset,
  getServerNowMs,
  getKolkataTimeParts,
  getKolkataDayNumber,
  formatTimeIST,
} from '../../utils/serverTime';

export const GREETING_PHRASES = {
  morning: 'Good morning',
  afternoon: 'Good afternoon',
  evening: 'Good evening',
  night: 'Good night',
};

const SESSION_SPLIT_KEY = 'cc_greeting_split_done';

export function getGreetingBandForHour(hour) {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export function getMsUntilNextBandBoundary(correctedNowMs) {
  const { hour, minute, second } = getKolkataTimeParts(correctedNowMs);
  let nextBoundaryHour;
  if (hour < 5) nextBoundaryHour = 5;
  else if (hour < 12) nextBoundaryHour = 12;
  else if (hour < 17) nextBoundaryHour = 17;
  else if (hour < 21) nextBoundaryHour = 21;
  else nextBoundaryHour = 29; // 05:00 next day

  const secondsUntil = (nextBoundaryHour - hour) * 3600 - minute * 60 - second;
  const subSecondMs = ((correctedNowMs % 1000) + 1000) % 1000;
  return Math.max(200, secondsUntil * 1000 - subSecondMs + 50);
}

export default function Greeting({
  profile: propProfile,
  user: propUser,
  role: propRole,
  sublineOverride,
  className = '',
}) {
  const auth = useAuth();
  const user = propUser !== undefined ? propUser : auth.user;
  const profile = propProfile !== undefined ? propProfile : auth.profile;
  const role = propRole !== undefined ? propRole : auth.role || profile?.role || 'student';

  const prefersReduced = useReducedMotion();
  const serverOffsetMs = useServerTimeOffset();

  const computeBand = useCallback(
    (offset = serverOffsetMs) => {
      const nowMs = getServerNowMs(offset);
      const { hour } = getKolkataTimeParts(nowMs);
      return getGreetingBandForHour(hour);
    },
    [serverOffsetMs]
  );

  const [band, setBand] = useState(() => computeBand(serverOffsetMs));

  // Re-evaluate immediately when offset updates, at each IST band boundary, and on visibilitychange
  useEffect(() => {
    let timeoutId = null;

    const scheduleNext = () => {
      const nowMs = getServerNowMs(serverOffsetMs);
      const { hour } = getKolkataTimeParts(nowMs);
      setBand(getGreetingBandForHour(hour));

      const waitMs = getMsUntilNextBandBoundary(nowMs);
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(scheduleNext, waitMs);
    };

    scheduleNext();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        scheduleNext();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [serverOffsetMs]);

  const greetingPhrase = GREETING_PHRASES[band] || GREETING_PHRASES.morning;
  const displayName = useMemo(
    () => getGreetingDisplayName(profile, user, role),
    [profile, user, role]
  );
  const fullGreetingText = `${greetingPhrase}, ${displayName}`;

  // SplitText once per session (sessionStorage), static afterwards
  const [shouldAnimateSplit, setShouldAnimateSplit] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return sessionStorage.getItem(SESSION_SPLIT_KEY) !== 'true';
    } catch {
      return false;
    }
  });

  const [isSplitSettled, setIsSplitSettled] = useState(() => !shouldAnimateSplit);

  const markSplitDone = useCallback(() => {
    try {
      sessionStorage.setItem(SESSION_SPLIT_KEY, 'true');
    } catch {
      // ignore storage restrictions
    }
    setIsSplitSettled(true);
    setShouldAnimateSplit(false);
  }, []);

  // Safety fallback so SplitText always settles to static (opacity 1, filter none, transform none)
  useEffect(() => {
    if (prefersReduced) {
      markSplitDone();
      return undefined;
    }
    if (!shouldAnimateSplit || isSplitSettled) return undefined;

    const graphemeCount = segmentGraphemes(fullGreetingText).length;
    const safetyMs = Math.min(2200, graphemeCount * 22 + 650);
    const timer = setTimeout(markSplitDone, safetyMs);
    return () => clearTimeout(timer);
  }, [prefersReduced, shouldAnimateSplit, isSplitSettled, fullGreetingText, markSplitDone]);

  // Real-data subline per role
  const [subline, setSubline] = useState(() => {
    if (sublineOverride !== undefined) return sublineOverride;
    if (role === 'admin') return 'Checking pending approvals...';
    if (role === 'coordinator') return 'Checking your event schedule...';
    return 'No events registered yet. Browse upcoming events.';
  });

  useEffect(() => {
    if (sublineOverride !== undefined) {
      setSubline(sublineOverride);
      return undefined;
    }

    if (!isSupabaseConfigured || !user?.id) {
      if (role === 'admin') setSubline('All caught up — no pending approvals right now.');
      else if (role === 'coordinator') setSubline('No upcoming events scheduled. Propose an event to get started.');
      else setSubline('No events registered yet. Browse upcoming events.');
      return undefined;
    }

    let active = true;

    async function loadSubline() {
      const nowMs = getServerNowMs(serverOffsetMs);
      const todayDayNum = getKolkataDayNumber(nowMs);

      try {
        if (role === 'student') {
          const [regsRes, notifRes] = await Promise.all([
            supabase
              .from('registrations')
              .select('id, status, event:event_id(id, title, start_time, end_time, status)')
              .eq('student_id', user.id)
              .eq('status', 'registered'),
            supabase
              .from('notifications')
              .select('event_id, type')
              .eq('user_id', user.id)
              .eq('is_read', false)
              .in('type', ['reminder_1h', 'reminder_24h']),
          ]);

          if (!active) return;
          if (regsRes.error) throw regsRes.error;

          const reminderByEvent = new Map();
          (notifRes?.data || []).forEach((n) => {
            if (n.event_id && (!reminderByEvent.has(n.event_id) || n.type === 'reminder_1h')) {
              reminderByEvent.set(n.event_id, n.type);
            }
          });

          const activeEvents = (regsRes.data || [])
            .map((row) => row.event)
            .filter(
              (evt) =>
                evt &&
                evt.start_time &&
                evt.status !== 'cancelled' &&
                evt.status !== 'rejected' &&
                evt.status !== 'completed'
            );

          // 1. Live event now
          const liveEvent = activeEvents.find((evt) => {
            if (evt.status !== 'approved') return false;
            const startMs = new Date(evt.start_time).getTime();
            const endMs = evt.end_time ? new Date(evt.end_time).getTime() : startMs + 2 * 3600000;
            return nowMs >= startMs && nowMs <= endMs;
          });

          if (liveEvent) {
            setSubline(`${liveEvent.title} is live. Scan to mark attendance.`);
            return;
          }

          // Upcoming approved events sorted by start_time
          const upcoming = activeEvents
            .filter((evt) => evt.status === 'approved' && new Date(evt.start_time).getTime() > nowMs)
            .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());

          // 2. Event today in Asia/Kolkata
          const todayEvent = upcoming.find(
            (evt) => getKolkataDayNumber(new Date(evt.start_time).getTime()) === todayDayNum
          );
          if (todayEvent) {
            const remType = reminderByEvent.get(todayEvent.id);
            const remSuffix = remType === 'reminder_1h' ? ' (1h reminder)' : remType === 'reminder_24h' ? ' (Reminder)' : '';
            setSubline(`You have ${todayEvent.title} today at ${formatTimeIST(todayEvent.start_time)}.${remSuffix}`);
            return;
          }

          // 3. Next registered event
          if (upcoming.length > 0) {
            const nextEvt = upcoming[0];
            const nextDayNum = getKolkataDayNumber(new Date(nextEvt.start_time).getTime());
            const diffDays = Math.max(1, nextDayNum - todayDayNum);
            const remType = reminderByEvent.get(nextEvt.id);
            const remSuffix = remType ? ' (24h reminder)' : '';
            setSubline(`Next: ${nextEvt.title} in ${diffDays} ${diffDays === 1 ? 'day' : 'days'}.${remSuffix}`);
            return;
          }

          // 4. None
          setSubline('No events registered yet. Browse upcoming events.');
          return;
        }

        if (role === 'coordinator') {
          const { data, error } = await supabase
            .from('events')
            .select('id, title, start_time, end_time, status')
            .eq('coordinator_id', user.id)
            .order('start_time', { ascending: true });

          if (!active) return;
          if (error) throw error;

          const ownEvents = data || [];
          const liveOwn = ownEvents.find((evt) => {
            if (evt.status !== 'approved' || !evt.start_time) return false;
            const startMs = new Date(evt.start_time).getTime();
            const endMs = evt.end_time ? new Date(evt.end_time).getTime() : startMs + 2 * 3600000;
            return nowMs >= startMs && nowMs <= endMs;
          });

          if (liveOwn) {
            setSubline(`${liveOwn.title} is live now.`);
            return;
          }

          const pendingCount = ownEvents.filter((evt) => evt.status === 'pending').length;
          if (pendingCount > 0) {
            setSubline(
              `You have ${pendingCount} event ${pendingCount === 1 ? 'proposal' : 'proposals'} pending approval.`
            );
            return;
          }

          const upcomingOwn = ownEvents.filter(
            (evt) => evt.status === 'approved' && evt.start_time && new Date(evt.start_time).getTime() > nowMs
          );
          if (upcomingOwn.length > 0) {
            const nextOwn = upcomingOwn[0];
            const nextDayNum = getKolkataDayNumber(new Date(nextOwn.start_time).getTime());
            if (nextDayNum === todayDayNum) {
              setSubline(`You have ${nextOwn.title} today at ${formatTimeIST(nextOwn.start_time)}.`);
            } else {
              const diffDays = Math.max(1, nextDayNum - todayDayNum);
              setSubline(`Next event: ${nextOwn.title} in ${diffDays} ${diffDays === 1 ? 'day' : 'days'}.`);
            }
            return;
          }

          setSubline('No upcoming events scheduled. Propose an event to get started.');
          return;
        }

        if (role === 'admin') {
          const [pendingEvtsRes, pendingCoordsRes, pendingPhotosRes] = await Promise.all([
            supabase.from('events').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
            supabase
              .from('coordinator_requests')
              .select('id', { count: 'exact', head: true })
              .eq('status', 'pending'),
            supabase
              .from('gallery_photos')
              .select('id', { count: 'exact', head: true })
              .in('status', ['pending', 'under_review'])
              .then((res) => (res.error ? { count: 0 } : res))
              .catch(() => ({ count: 0 })),
          ]);

          if (!active) return;

          const evtCount = pendingEvtsRes?.count || 0;
          const coordCount = pendingCoordsRes?.count || 0;
          const photoCount = pendingPhotosRes?.count || 0;

          const parts = [];
          if (evtCount > 0) parts.push(`${evtCount} ${evtCount === 1 ? 'event' : 'events'}`);
          if (coordCount > 0) {
            parts.push(`${coordCount} coordinator ${coordCount === 1 ? 'request' : 'requests'}`);
          }
          if (photoCount > 0) {
            parts.push(`${photoCount} gallery ${photoCount === 1 ? 'photo' : 'photos'}`);
          }

          if (parts.length > 0) {
            setSubline(`Pending approvals: ${parts.join(', ')}.`);
          } else {
            setSubline('All caught up — no pending approvals right now.');
          }
        }
      } catch (err) {
        console.warn('Greeting subline fetch error:', err);
        if (!active) return;
        if (role === 'admin') setSubline('All caught up — no pending approvals right now.');
        else if (role === 'coordinator') setSubline('No upcoming events scheduled. Propose an event to get started.');
        else setSubline('No events registered yet. Browse upcoming events.');
      }
    }

    loadSubline();
    return () => {
      active = false;
    };
  }, [user?.id, role, serverOffsetMs, sublineOverride, band]);

  const useAnimatedSplit = shouldAnimateSplit && !isSplitSettled && !prefersReduced;

  return (
    <div className={`space-y-1.5 relative z-20 ${className}`}>
      <h1
        data-testid="greeting-heading"
        className="font-serif font-bold tracking-tight text-ink text-[clamp(32px,5vw,56px)] leading-[1.25] pb-[0.12em] break-words [overflow-wrap:anywhere]"
      >
        {useAnimatedSplit ? (
          <SplitText
            text={fullGreetingText}
            delay={22}
            immediate={true}
            onLetterAnimationComplete={markSplitDone}
          />
        ) : (
          <span
            className="inline-block max-w-full pb-[0.12em]"
            style={{ opacity: 1, filter: 'none', transform: 'none' }}
          >
            {fullGreetingText}
          </span>
        )}
      </h1>
      <p
        data-testid="greeting-subline"
        className="text-sm sm:text-base text-muted font-normal leading-relaxed"
      >
        {subline}
      </p>
    </div>
  );
}
