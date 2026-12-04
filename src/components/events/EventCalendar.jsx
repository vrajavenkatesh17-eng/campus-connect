/**
 * Campus Connect — FXEC Autonomous Event Management System
 * S-CAL Calendar: Built on react-day-picker v10 + date-fns (both MIT) + React Bits controls.
 *
 * Features:
 * - Role-aware calendar_range(from, to, scope) with +/- 1 month range & prefetching via TanStack Query
 * - Optimistic cache updates + invalidation on register, cancel, waitlist promotion, and admin approval
 * - Views (AppSegmented): Month (default) | Agenda | History
 * - Scope toggle: My events | All events
 * - Month/Year jump (AppSelect), Today button, keyboard grid nav, mobile swipe
 * - Colour + Shape markers (max 3 + "+N"), WarmTooltip on hover/focus, Legend under grid
 * - Desktop side panel & Mobile bottom sheet with Spotlight cards, Counter countdown,
 *   Google Calendar + .ics export, Hold-to-Cancel, Scan attendance, Coordinator & Admin actions
 * - History grouped by Academic Year & Month + Activity Statement PDF export
 * - S-N2 motion (200ms month slide, one-time spring marker pop, selected day ring, reduced-motion safe)
 */

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DayPicker } from 'react-day-picker';
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  setMonth,
  setYear,
} from 'date-fns';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Users,
  QrCode,
  ExternalLink,
  Download,
  Check,
  Minus,
  X,
  CheckCircle2,
  XCircle,
  Sparkles,
  FileText,
  RefreshCw,
  Award,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAppSettings } from '../../hooks/useAppSettings';
import { eventService } from '../../services/eventService';
import {
  fetchCalendarRange,
  fetchAttendedHistory,
  optimisticUpdateCalendarEvent,
  invalidateCalendarQueries,
} from '../../services/calendarService';
import {
  buildGoogleCalendarUrl,
  downloadEventIcs,
  getEventIstDayKeys,
  toIstDayKey,
  dayKeyToDate,
  formatIstTimeRange,
  formatIstFullDate,
  computeAcademicYear,
} from '../../utils/calendarExport';
import { downloadActivityStatementPDF } from '../../utils/activityStatementPdf';
import { useServerTimeOffset, getServerNowMs } from '../../utils/serverTime';
import AppButton from '../app/AppButton';
import AppSegmented from '../app/AppSegmented';
import AppSelect from '../app/AppSelect';
import AppHoldButton from '../app/AppHoldButton';
import AppSpotlightCard from '../app/AppSpotlightCard';
import AppTooltip from '../app/AppTooltip';
import { WarmTooltipGroup } from '../ui/WarmTooltip/WarmTooltip';
import Counter from '../ui/Counter/Counter';
import Badge from '../common/Badge';
import Modal from '../common/Modal';
import Textarea from '../common/Textarea';
import EmptyState from '../common/EmptyState';
import Input from '../common/Input';
import './EventCalendar.css';

const MONTH_OPTIONS = [
  { value: '0', label: 'January' },
  { value: '1', label: 'February' },
  { value: '2', label: 'March' },
  { value: '3', label: 'April' },
  { value: '4', label: 'May' },
  { value: '5', label: 'June' },
  { value: '6', label: 'July' },
  { value: '7', label: 'August' },
  { value: '8', label: 'September' },
  { value: '9', label: 'October' },
  { value: '10', label: 'November' },
  { value: '11', label: 'December' },
];

const STATUS_META = {
  registered: { label: 'Registered', variant: 'primary' },
  waitlisted: { label: 'Waitlisted', variant: 'info' },
  attended: { label: 'Attended', variant: 'success' },
  missed: { label: 'Missed', variant: 'neutral' },
  cancelled: { label: 'Cancelled', variant: 'danger' },
  pending_approval: { label: 'Pending Approval', variant: 'warning' },
  coordinator_own: { label: 'Hosting', variant: 'primary' },
};

/**
 * Distinct Colour + Shape Day Marker (never colour alone)
 */
function DayMarkerGlyph({ status, animateSpring, index }) {
  const prefersReduced = useReducedMotion();

  const inner = (() => {
    switch (status) {
      case 'attended':
        return (
          <span
            title="Attended"
            className="inline-flex items-center justify-center w-3 h-3 rounded-full bg-success/15 text-success"
          >
            <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
          </span>
        );
      case 'waitlisted':
        return (
          <span
            title="Waitlisted"
            className="inline-block w-2.5 h-2.5 rounded-full border-2 border-primary bg-transparent"
          />
        );
      case 'missed':
        return (
          <span
            title="Missed"
            className="inline-flex items-center justify-center w-3 h-2 text-muted"
          >
            <Minus className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
          </span>
        );
      case 'cancelled':
        return (
          <span
            title="Cancelled"
            className="inline-flex items-center justify-center w-3 h-3 text-danger"
          >
            <X className="w-2.5 h-2.5 stroke-[2.75]" aria-hidden="true" />
          </span>
        );
      case 'pending_approval':
        return (
          <span
            title="Pending approval"
            className="inline-block w-3 h-2 rounded-[3px] border border-warning cc-marker-hatched"
          />
        );
      case 'registered':
      case 'coordinator_own':
        return (
          <span
            title={status === 'coordinator_own' ? 'Own event' : 'Registered'}
            className="inline-block w-2.5 h-2.5 rounded-full bg-primary"
          />
        );
      default:
        return (
          <span
            title="Open campus event"
            className="inline-block w-2 h-2 rotate-45 border border-muted/80 bg-transparent"
          />
        );
    }
  })();

  if (!animateSpring || prefersReduced) {
    return <span className="inline-flex items-center justify-center">{inner}</span>;
  }

  return (
    <motion.span
      initial={{ scale: 0.3, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 22, delay: index * 0.03 }}
      className="inline-flex items-center justify-center"
    >
      {inner}
    </motion.span>
  );
}

/**
 * Single event card inside the Day Panel / Agenda View
 */
function CalendarEventCard({
  event,
  role,
  serverNowMs,
  onCancelRegistration,
  onAdminDecide,
  isCancellingId,
}) {
  const startMs = new Date(event.start_time).getTime();
  const endMs = event.end_time ? new Date(event.end_time).getTime() : startMs + 2 * 3600000;
  const isLive = event.status === 'approved' && serverNowMs >= startMs && serverNowMs <= endMs;
  const isUpcoming = event.status === 'approved' && startMs > serverNowMs;
  const isMultiDay = toIstDayKey(event.start_time) !== toIstDayKey(Math.max(startMs, endMs - 1));

  const statusInfo = STATUS_META[event.my_status];
  const detailPath = role === 'student' || role === 'coordinator' || role === 'admin'
    ? `/student/events/${event.id}`
    : `/events/${event.id}`;

  const googleUrl = useMemo(() => buildGoogleCalendarUrl(event), [event]);

  return (
    <AppSpotlightCard className="shadow-xs">
      <div className="space-y-3">
        {/* Top Row: Poster thumb + Title + Status */}
        <div className="flex items-start gap-3">
          {event.poster_url ? (
            <img
              src={event.poster_url}
              alt={event.title}
              className="w-14 h-16 rounded-[10px] object-cover border border-line shrink-0 bg-surface-2"
            />
          ) : (
            <div className="w-14 h-16 rounded-[10px] bg-primary-soft border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <CalendarIcon className="w-5 h-5" />
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {statusInfo && (
                <Badge variant={statusInfo.variant} size="sm" className="text-xs">
                  {event.my_status === 'waitlisted' && event.waitlist_position
                    ? `Waitlist #${event.waitlist_position}`
                    : statusInfo.label}
                </Badge>
              )}
              {isLive && (
                <Badge variant="success" size="sm" className="text-xs">
                  Live Now
                </Badge>
              )}
              {event.status === 'pending' && (
                <Badge variant="warning" size="sm" className="text-xs">
                  Pending
                </Badge>
              )}
            </div>
            <h4
              className={`font-serif font-bold text-base text-ink leading-snug ${
                event.my_status === 'cancelled' ? 'line-through opacity-75' : ''
              }`}
            >
              {event.title}
            </h4>
          </div>
        </div>

        {/* Metadata */}
        <div className="space-y-1.5 text-xs text-muted">
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>
              {isMultiDay ? `${formatIstFullDate(event.start_time)} • ` : ''}
              {formatIstTimeRange(event.start_time, event.end_time)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>{event.venue_name || 'FXEC Campus'}</span>
          </div>
          {(role === 'coordinator' || role === 'admin') && (
            <div className="flex items-center gap-2">
              <Users className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="tabular-nums">
                {event.registered_count || 0} / {event.seat_capacity || 100} registered
                {event.waiting_count > 0 ? ` (${event.waiting_count} waitlisted)` : ''}
              </span>
            </div>
          )}
        </div>

        {/* Countdown when upcoming */}
        {isUpcoming && (
          <div className="px-3 py-1.5 rounded-[10px] bg-surface-2 border border-line flex items-center justify-between text-xs">
            <span className="text-muted font-medium">Starts in</span>
            <span className="font-mono font-bold text-primary tabular-nums">
              <Counter targetDate={event.start_time} />
            </span>
          </div>
        )}

        {/* Primary & Secondary Actions */}
        <div className="pt-2 border-t border-line flex flex-wrap items-center gap-2">
          <Link to={detailPath}>
            <AppButton variant="primary" size="sm">
              View event
            </AppButton>
          </Link>

          {event.status !== 'cancelled' && (
            <>
              <a href={googleUrl} target="_blank" rel="noopener noreferrer">
                <AppButton variant="secondary" size="sm" icon={ExternalLink}>
                  Google Calendar
                </AppButton>
              </a>
              <AppButton
                variant="secondary"
                size="sm"
                icon={Download}
                onClick={() => downloadEventIcs(event)}
              >
                .ics
              </AppButton>
            </>
          )}

          {/* Student: Live Scan */}
          {role === 'student' &&
            isLive &&
            (event.my_status === 'registered' || event.my_status === 'attended') && (
              <Link to="/student/scan">
                <AppButton variant="primary" size="sm" icon={QrCode}>
                  Scan attendance
                </AppButton>
              </Link>
            )}

          {/* Student: Cancel registration (Hold Button, upcoming only) */}
          {(role === 'student' || event.my_status === 'registered' || event.my_status === 'waitlisted') &&
            isUpcoming &&
            (event.my_status === 'registered' || event.my_status === 'waitlisted') && (
              <AppHoldButton
                variant="danger"
                holdTime={1500}
                doneLabel="Cancelled"
                disabled={isCancellingId === event.id}
                onHold={() => onCancelRegistration(event)}
              >
                {isCancellingId === event.id ? 'Cancelling...' : 'Hold to cancel'}
              </AppHoldButton>
            )}

          {/* Coordinator actions */}
          {role === 'coordinator' && (
            <>
              <Link to={`/coordinator/events/${event.id}/attendees`}>
                <AppButton variant="secondary" size="sm" icon={Users}>
                  Roster
                </AppButton>
              </Link>
              {isLive && (
                <Link to={`/coordinator/events/${event.id}/live`}>
                  <AppButton variant="primary" size="sm" icon={QrCode}>
                    Live QR
                  </AppButton>
                </Link>
              )}
            </>
          )}

          {/* Admin actions for pending events */}
          {role === 'admin' && event.status === 'pending' && (
            <>
              <AppButton
                variant="primary"
                size="sm"
                icon={CheckCircle2}
                onClick={() => onAdminDecide(event, 'approved')}
              >
                Approve
              </AppButton>
              <AppButton
                variant="danger"
                size="sm"
                icon={XCircle}
                onClick={() => onAdminDecide(event, 'rejected')}
              >
                Reject
              </AppButton>
            </>
          )}
        </div>
      </div>
    </AppSpotlightCard>
  );
}

export default function EventCalendar({ events: propEvents = null }) {
  const { user, profile, role } = useAuth();
  const { showToast } = useToast();
  const { academicYearStartMonth } = useAppSettings();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const prefersReduced = useReducedMotion();
  const serverOffsetMs = useServerTimeOffset();
  const serverNowMs = getServerNowMs(serverOffsetMs);

  const effectiveRole = role || (user ? 'student' : 'visitor');
  const todayIstKey = toIstDayKey(serverNowMs);
  const serverTodayDate = useMemo(() => dayKeyToDate(todayIstKey), [todayIstKey]);

  // Views & Scope
  const [viewMode, setViewMode] = useState('month'); // 'month' | 'agenda' | 'history'
  const [scope, setScope] = useState(() => (user ? 'mine' : 'all'));
  const userModifiedScopeRef = useRef(false);
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(serverTodayDate));
  const [selectedDayKey, setSelectedDayKey] = useState(() => todayIstKey);
  const [monthSlideDir, setMonthSlideDir] = useState(1);
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);

  // History filters
  const [historyYearFilter, setHistoryYearFilter] = useState('all');
  const [historySearch, setHistorySearch] = useState('');

  // Action states
  const [isCancellingId, setIsCancellingId] = useState(null);
  const [rejectTargetEvent, setRejectTargetEvent] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [isDecidingEvent, setIsDecidingEvent] = useState(false);

  // Ensure scope defaults cleanly once AuthContext hydrates
  useEffect(() => {
    if (!user) {
      setScope('all');
    } else if (!userModifiedScopeRef.current) {
      setScope('mine');
    }
  }, [user]);

  // One-time marker spring pop guard (never re-animates on refetch)
  const hasMarkersPoppedRef = useRef(false);
  const [shouldAnimateMarkers, setShouldAnimateMarkers] = useState(true);

  // Month range [visibleMonth - 1, visibleMonth + 1]
  const rangeBounds = useMemo(() => {
    const fromDate = startOfMonth(subMonths(visibleMonth, 1));
    const toDate = endOfMonth(addMonths(visibleMonth, 1));
    return {
      monthKey: format(visibleMonth, 'yyyy-MM'),
      fromIso: fromDate.toISOString(),
      toIso: toDate.toISOString(),
    };
  }, [visibleMonth]);

  // Fetch visible month +/- 1 via TanStack Query
  const {
    data: fetchedEvents = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['calendar-range', rangeBounds.monthKey, scope, user?.id || 'anon', effectiveRole],
    queryFn: () =>
      fetchCalendarRange({
        fromIso: rangeBounds.fromIso,
        toIso: rangeBounds.toIso,
        scope,
        userId: user?.id || null,
        role: effectiveRole,
      }),
    enabled: propEvents === null && viewMode !== 'history',
    staleTime: 60 * 1000,
  });

  // Mark spring pop as finished after first non-empty render
  useEffect(() => {
    if (!isLoading && fetchedEvents.length > 0 && !hasMarkersPoppedRef.current) {
      const t = setTimeout(() => {
        hasMarkersPoppedRef.current = true;
        setShouldAnimateMarkers(false);
      }, 600);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [isLoading, fetchedEvents.length]);

  // Prefetch adjacent months (-2 and +2 outer boundaries)
  useEffect(() => {
    if (propEvents !== null || viewMode === 'history') return;
    const neighbors = [subMonths(visibleMonth, 1), addMonths(visibleMonth, 1)];
    neighbors.forEach((m) => {
      const mKey = format(m, 'yyyy-MM');
      const fromIso = startOfMonth(subMonths(m, 1)).toISOString();
      const toIso = endOfMonth(addMonths(m, 1)).toISOString();
      queryClient.prefetchQuery({
        queryKey: ['calendar-range', mKey, scope, user?.id || 'anon', effectiveRole],
        queryFn: () =>
          fetchCalendarRange({
            fromIso,
            toIso,
            scope,
            userId: user?.id || null,
            role: effectiveRole,
          }),
        staleTime: 60 * 1000,
      });
    });
  }, [visibleMonth, scope, user?.id, effectiveRole, propEvents, viewMode, queryClient]);

  // History query (when History tab active)
  const {
    data: historyRecords = [],
    isLoading: isLoadingHistory,
    isError: isErrorHistory,
    refetch: refetchHistory,
  } = useQuery({
    queryKey: ['student-attended-history', user?.id || 'anon', academicYearStartMonth || 6],
    queryFn: () => fetchAttendedHistory(user?.id, academicYearStartMonth || 6),
    enabled: viewMode === 'history' && Boolean(user?.id),
    staleTime: 2 * 60 * 1000,
  });

  const activeEvents = propEvents !== null ? propEvents : fetchedEvents;

  // Map events to every IST day key they span (multi-day & midnight-crossing safe)
  const eventsByDay = useMemo(() => {
    const map = new Map();
    (activeEvents || []).forEach((evt) => {
      const keys = getEventIstDayKeys(evt.start_time, evt.end_time);
      keys.forEach((dayKey) => {
        if (!map.has(dayKey)) map.set(dayKey, []);
        map.get(dayKey).push(evt);
      });
    });
    return map;
  }, [activeEvents]);

  // Filter events strictly inside visibleMonth for Agenda & empty-month checks
  const visibleMonthPrefix = format(visibleMonth, 'yyyy-MM');
  const visibleMonthEvents = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const [dayKey, evts] of eventsByDay.entries()) {
      if (!dayKey.startsWith(visibleMonthPrefix)) continue;
      for (const evt of evts) {
        if (!seen.has(evt.id)) {
          seen.add(evt.id);
          list.push(evt);
        }
      }
    }
    return list.sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());
  }, [eventsByDay, visibleMonthPrefix]);

  const selectedDayEvents = useMemo(() => {
    return eventsByDay.get(selectedDayKey) || [];
  }, [eventsByDay, selectedDayKey]);

  const selectedDateObj = useMemo(() => dayKeyToDate(selectedDayKey), [selectedDayKey]);

  // Navigation handlers
  const goToMonth = useCallback(
    (nextMonth) => {
      const normalized = startOfMonth(nextMonth);
      setMonthSlideDir(normalized >= visibleMonth ? 1 : -1);
      setVisibleMonth(normalized);
    },
    [visibleMonth]
  );

  const handleTodayClick = () => {
    goToMonth(serverTodayDate);
    setSelectedDayKey(todayIstKey);
  };

  const yearOptions = useMemo(() => {
    const baseYear = serverTodayDate.getFullYear();
    const years = [];
    for (let y = baseYear - 3; y <= baseYear + 2; y++) {
      years.push({ value: String(y), label: String(y) });
    }
    return years;
  }, [serverTodayDate]);

  // Touch swipe on mobile to switch months
  const touchStartXRef = useRef(null);
  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches?.[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) > 55) {
      if (delta > 0) goToMonth(subMonths(visibleMonth, 1));
      else goToMonth(addMonths(visibleMonth, 1));
    }
  };

  // Actions: Cancel registration with optimistic update + invalidation
  const handleCancelRegistration = async (evt) => {
    setIsCancellingId(evt.id);
    try {
      await eventService.cancelRegistration(evt.id);
      optimisticUpdateCalendarEvent(queryClient, evt.id, (prev) => ({
        ...prev,
        my_status: 'cancelled',
        registered_count: Math.max(0, (prev.registered_count || 1) - 1),
      }));
      invalidateCalendarQueries(queryClient);
      showToast(`Cancelled registration for "${evt.title}".`, 'info');
    } catch (err) {
      showToast(err.message || 'Could not cancel registration.', 'error');
    } finally {
      setIsCancellingId(null);
    }
  };

  // Admin approval / rejection
  const handleAdminDecide = async (evt, decision) => {
    if (decision === 'rejected') {
      setRejectTargetEvent(evt);
      setRejectReason('');
      return;
    }
    setIsDecidingEvent(true);
    try {
      await eventService.adminDecideEvent(evt.id, 'approved');
      optimisticUpdateCalendarEvent(queryClient, evt.id, (prev) => ({
        ...prev,
        status: 'approved',
        my_status: prev.coordinator_id === user?.id ? 'coordinator_own' : prev.my_status,
      }));
      invalidateCalendarQueries(queryClient);
      showToast(`Approved "${evt.title}".`, 'success');
    } catch (err) {
      showToast(err.message || 'Approval failed.', 'error');
    } finally {
      setIsDecidingEvent(false);
    }
  };

  const submitAdminRejection = async (e) => {
    e.preventDefault();
    if (!rejectTargetEvent || !rejectReason.trim()) return;
    setIsDecidingEvent(true);
    try {
      await eventService.adminDecideEvent(rejectTargetEvent.id, 'rejected', rejectReason.trim());
      optimisticUpdateCalendarEvent(queryClient, rejectTargetEvent.id, (prev) => ({
        ...prev,
        status: 'rejected',
      }));
      invalidateCalendarQueries(queryClient);
      showToast(`Rejected "${rejectTargetEvent.title}".`, 'info');
      setRejectTargetEvent(null);
      setRejectReason('');
    } catch (err) {
      showToast(err.message || 'Rejection failed.', 'error');
    } finally {
      setIsDecidingEvent(false);
    }
  };

  // Custom DayButton inside react-day-picker v10 (AppButton + Markers + WarmTooltip)
  const CalendarDayButton = useCallback(
    ({ day, modifiers, className: _dpClassName, children: _children, ...buttonProps }) => {
      const dayKey = day.isoDate || toIstDayKey(day.date);
      const dayEvts = eventsByDay.get(dayKey) || [];
      const isSelected = Boolean(modifiers.selected);
      const isTodayCell = Boolean(modifiers.today);
      const isOutside = Boolean(modifiers.outside);

      const tooltipLines = dayEvts.slice(0, 4).map((ev) => {
        const timeText = new Date(ev.start_time).toLocaleTimeString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        });
        const waitlistSuffix =
          ev.my_status === 'waitlisted' && ev.waitlist_position
            ? ` (Waitlist #${ev.waitlist_position})`
            : '';
        return `${ev.title} · ${timeText}${waitlistSuffix}`;
      });
      if (dayEvts.length > 4) {
        tooltipLines.push(`+${dayEvts.length - 4} more`);
      }

      const dayButtonContent = (
        <AppButton
          {...buttonProps}
          variant="ghost"
          spark={false}
          data-day={dayKey}
          data-event-count={dayEvts.length}
          onClick={(e) => {
            buttonProps.onClick?.(e);
            setSelectedDayKey(dayKey);
            if (typeof window !== 'undefined' && window.innerWidth < 1024) {
              setIsMobileSheetOpen(true);
            }
          }}
          className={`!w-full !h-auto !min-h-[54px] sm:!min-h-[72px] !p-1.5 !rounded-[12px] flex flex-col items-center justify-between border transition-colors relative ${
            isSelected
              ? 'bg-primary-soft/65 border-primary text-ink'
              : isTodayCell
              ? 'bg-surface border-primary/50 ring-1 ring-primary/50 text-ink'
              : 'bg-surface border-line/70 hover:bg-surface-2 text-ink'
          } ${isOutside ? 'opacity-40' : ''}`}
        >
          {/* Animated selection ring */}
          {isSelected && (
            <motion.span
              layoutId={prefersReduced ? undefined : 'cal-selected-ring'}
              transition={prefersReduced ? { duration: 0.1 } : { type: 'spring', stiffness: 450, damping: 32 }}
              className="absolute inset-0 rounded-[12px] ring-2 ring-primary pointer-events-none"
              aria-hidden="true"
            />
          )}

          {/* Day Number */}
          <span
            className={`text-xs sm:text-sm font-semibold w-6 h-6 rounded-full flex items-center justify-center relative z-10 ${
              isTodayCell
                ? 'bg-primary text-on-primary font-bold'
                : isSelected
                ? 'text-primary font-bold'
                : 'text-ink'
            }`}
          >
            {day.date.getDate()}
          </span>

          {/* Distinct Colour + Shape Markers (max 3 then +N) */}
          {dayEvts.length > 0 ? (
            <div className="flex flex-wrap items-center justify-center gap-1 mt-1 relative z-10 max-w-full">
              {dayEvts.slice(0, 3).map((ev, idx) => (
                <DayMarkerGlyph
                  key={`${ev.id}-${idx}`}
                  status={ev.my_status}
                  animateSpring={shouldAnimateMarkers}
                  index={idx}
                />
              ))}
              {dayEvts.length > 3 && (
                <span className="text-xs font-bold text-muted leading-none" aria-hidden="true">
                  +{dayEvts.length - 3}
                </span>
              )}
            </div>
          ) : (
            <span className="h-3" aria-hidden="true" />
          )}
        </AppButton>
      );

      if (dayEvts.length === 0) {
        return dayButtonContent;
      }

      return (
        <AppTooltip content={tooltipLines.join('\n')} side="top">
          {dayButtonContent}
        </AppTooltip>
      );
    },
    [eventsByDay, prefersReduced, shouldAnimateMarkers]
  );

  // History View Grouped Data
  const historyAcademicYears = useMemo(() => {
    const years = Array.from(new Set((historyRecords || []).map((r) => r.academic_year).filter(Boolean)));
    return [
      { value: 'all', label: 'All Academic Years' },
      ...years.map((y) => ({ value: y, label: `AY ${y}` })),
    ];
  }, [historyRecords]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return (historyRecords || []).filter((r) => {
      if (historyYearFilter !== 'all' && r.academic_year !== historyYearFilter) return false;
      if (q && !r.title?.toLowerCase().includes(q) && !r.venue_name?.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [historyRecords, historyYearFilter, historySearch]);

  const groupedHistory = useMemo(() => {
    const ayMap = new Map();
    filteredHistory.forEach((rec) => {
      const ay = rec.academic_year || 'Academic Year';
      const monthLabel = new Date(rec.start_time).toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        month: 'long',
        year: 'numeric',
      });
      if (!ayMap.has(ay)) ayMap.set(ay, new Map());
      const mMap = ayMap.get(ay);
      if (!mMap.has(monthLabel)) mMap.set(monthLabel, []);
      mMap.get(monthLabel).push(rec);
    });
    return ayMap;
  }, [filteredHistory]);

  // Agenda grouped by IST day key
  const agendaGroups = useMemo(() => {
    const groups = [];
    const sortedKeys = Array.from(eventsByDay.keys())
      .filter((k) => k.startsWith(visibleMonthPrefix))
      .sort();
    sortedKeys.forEach((k) => {
      groups.push({ dayKey: k, events: eventsByDay.get(k) || [] });
    });
    return groups;
  }, [eventsByDay, visibleMonthPrefix]);

  const handleDownloadStatement = () => {
    try {
      const stmtId = downloadActivityStatementPDF({
        profile,
        user,
        records: filteredHistory,
        academicYearFilter: historyYearFilter,
      });
      showToast(`Activity statement downloaded (${stmtId}).`, 'success');
    } catch (err) {
      showToast(err.message || 'Unable to generate PDF statement.', 'error');
    }
  };

  const viewTabs = useMemo(() => {
    const base = [
      { label: 'Month', value: 'month' },
      { label: 'Agenda', value: 'agenda' },
    ];
    if (user) {
      base.push({ label: 'History', value: 'history' });
    }
    return base;
  }, [user]);

  const dayPanelContent = (
    <div className="space-y-4" data-testid="calendar-day-panel">
      <div className="flex items-center justify-between border-b border-line pb-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            Selected Date
          </p>
          <h3 className="font-serif text-lg font-bold text-ink">
            {formatIstFullDate(selectedDateObj)}
          </h3>
        </div>
        <Badge variant={selectedDayEvents.length > 0 ? 'primary' : 'neutral'} size="sm">
          {selectedDayEvents.length} {selectedDayEvents.length === 1 ? 'event' : 'events'}
        </Badge>
      </div>

      {selectedDayEvents.length === 0 ? (
        <div className="p-6 rounded-[18px] bg-surface-2/60 border border-line text-center space-y-3">
          <CalendarIcon className="w-8 h-8 text-muted mx-auto" />
          <p className="text-sm font-semibold text-ink">No events on this date</p>
          <p className="text-xs text-muted">
            {scope === 'mine'
              ? 'Switch to All events or browse upcoming sessions to reserve a seat.'
              : 'Select another highlighted day or browse upcoming events.'}
          </p>
          <AppButton
            variant="secondary"
            size="sm"
            onClick={() => navigate('/events')}
          >
            Browse events
          </AppButton>
        </div>
      ) : (
        <div className="space-y-3">
          {selectedDayEvents.map((evt) => (
            <CalendarEventCard
              key={evt.id}
              event={evt}
              role={effectiveRole}
              serverNowMs={serverNowMs}
              onCancelRegistration={handleCancelRegistration}
              onAdminDecide={handleAdminDecide}
              isCancellingId={isCancellingId}
            />
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6" data-testid="event-calendar-root">
      {/* Top Toolbar: Views, Scope, Month/Year Jump */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-line">
        <div className="flex flex-wrap items-center gap-3">
          <AppSegmented
            items={viewTabs}
            value={viewMode}
            onChange={setViewMode}
            size="md"
            aria-label="Calendar view mode"
          />

          {user && viewMode !== 'history' && (
            <AppSegmented
              items={[
                { label: 'My events', value: 'mine' },
                { label: 'All events', value: 'all' },
              ]}
              value={scope}
              onChange={(val) => {
                userModifiedScopeRef.current = true;
                setScope(val);
              }}
              size="md"
              aria-label="Calendar event scope"
            />
          )}
        </div>

        {viewMode !== 'history' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-36">
              <AppSelect
                options={MONTH_OPTIONS}
                value={String(visibleMonth.getMonth())}
                onChange={(e, val) => {
                  const mIdx = parseInt(val ?? e?.target?.value ?? '0', 10);
                  goToMonth(setMonth(visibleMonth, mIdx));
                }}
                size="sm"
                aria-label="Jump to month"
              />
            </div>

            <div className="w-24">
              <AppSelect
                options={yearOptions}
                value={String(visibleMonth.getFullYear())}
                onChange={(e, val) => {
                  const yVal = parseInt(val ?? e?.target?.value ?? String(visibleMonth.getFullYear()), 10);
                  goToMonth(setYear(visibleMonth, yVal));
                }}
                size="sm"
                aria-label="Jump to year"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <AppButton
                variant="secondary"
                size="sm"
                onClick={() => goToMonth(subMonths(visibleMonth, 1))}
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </AppButton>
              <AppButton variant="secondary" size="sm" onClick={handleTodayClick}>
                Today
              </AppButton>
              <AppButton
                variant="secondary"
                size="sm"
                onClick={() => goToMonth(addMonths(visibleMonth, 1))}
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </AppButton>
            </div>
          </div>
        )}
      </div>

      {/* VIEW 1: MONTH VIEW */}
      {viewMode === 'month' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Calendar Grid Column */}
          <div className="lg:col-span-7 space-y-4">
            {isError ? (
              <div className="p-8 rounded-[20px] bg-surface border border-danger/30 text-center space-y-3">
                <p className="text-sm font-semibold text-ink">
                  Unable to load calendar events right now.
                </p>
                <AppButton variant="secondary" size="sm" icon={RefreshCw} onClick={() => refetch()}>
                  Retry
                </AppButton>
              </div>
            ) : isLoading ? (
              <div
                className="p-4 rounded-[20px] bg-surface border border-line space-y-3 animate-pulse"
                aria-label="Loading calendar"
              >
                <div className="grid grid-cols-7 gap-2">
                  {Array.from({ length: 7 }).map((_, idx) => (
                    <div key={`h-${idx}`} className="h-5 rounded bg-surface-2" />
                  ))}
                  {Array.from({ length: 35 }).map((_, idx) => (
                    <div key={`c-${idx}`} className="h-14 sm:h-16 rounded-[12px] bg-surface-2" />
                  ))}
                </div>
              </div>
            ) : (
              <div
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                className="rounded-[20px] bg-surface border border-line p-3 sm:p-5 shadow-xs"
              >
                <WarmTooltipGroup delay={250} warmWindow={250}>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={rangeBounds.monthKey}
                      initial={
                        prefersReduced
                          ? { opacity: 0 }
                          : { opacity: 0, x: monthSlideDir * 24 }
                      }
                      animate={{ opacity: 1, x: 0 }}
                      exit={
                        prefersReduced
                          ? { opacity: 0 }
                          : { opacity: 0, x: monthSlideDir * -24 }
                      }
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <DayPicker
                        mode="single"
                        hideNavigation
                        timeZone="Asia/Kolkata"
                        noonSafe
                        today={serverTodayDate}
                        month={visibleMonth}
                        onMonthChange={goToMonth}
                        selected={selectedDateObj}
                        onSelect={(d) => {
                          if (d) setSelectedDayKey(toIstDayKey(d));
                        }}
                        showOutsideDays={false}
                        labels={{
                          labelDayButton: (d) =>
                            new Date(d).toLocaleDateString('en-IN', {
                              timeZone: 'Asia/Kolkata',
                              weekday: 'long',
                              month: 'long',
                              day: 'numeric',
                              year: 'numeric',
                            }),
                        }}
                        classNames={{
                          root: 'cc-daypicker-root',
                          months: 'cc-daypicker-months',
                          month: 'cc-daypicker-month',
                          month_caption: 'sr-only',
                          month_grid: 'cc-daypicker-grid',
                          weekdays: 'cc-daypicker-weekdays',
                          weekday: 'cc-daypicker-weekday',
                          week: 'cc-daypicker-week',
                          day: 'cc-daypicker-day',
                          outside: 'cc-daypicker-day--outside',
                        }}
                        components={{
                          DayButton: CalendarDayButton,
                        }}
                      />
                    </motion.div>
                  </AnimatePresence>
                </WarmTooltipGroup>

                {/* Empty month gentle message */}
                {visibleMonthEvents.length === 0 && (
                  <div className="mt-4 pt-4 border-t border-line flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted">
                    <span>
                      No {scope === 'mine' ? 'personal' : 'campus'} events scheduled in{' '}
                      {format(visibleMonth, 'MMMM yyyy')}.
                    </span>
                    <AppButton variant="secondary" size="sm" onClick={() => navigate('/events')}>
                      Browse events
                    </AppButton>
                  </div>
                )}
              </div>
            )}

            {/* Colour + Shape Legend Under Grid */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5 rounded-[14px] bg-surface-2/70 border border-line text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <DayMarkerGlyph status="registered" animateSpring={false} index={0} />
                <span>Registered</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <DayMarkerGlyph status="waitlisted" animateSpring={false} index={0} />
                <span>Waitlisted</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <DayMarkerGlyph status="attended" animateSpring={false} index={0} />
                <span>Attended</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <DayMarkerGlyph status="missed" animateSpring={false} index={0} />
                <span>Missed</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <DayMarkerGlyph status="cancelled" animateSpring={false} index={0} />
                <span>Cancelled</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <DayMarkerGlyph status="pending_approval" animateSpring={false} index={0} />
                <span>Pending</span>
              </span>
            </div>
          </div>

          {/* Side Panel on Desktop (and fallback section on Mobile below grid) */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="rounded-[20px] bg-surface border border-line p-5 shadow-xs">
              {dayPanelContent}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Sheet for Selected Day (<1024px) */}
      {viewMode === 'month' && isMobileSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-navy-deep/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Events for selected day"
          onClick={() => setIsMobileSheetOpen(false)}
        >
          <div
            className="w-full max-h-[82dvh] overflow-y-auto bg-surface rounded-t-[24px] border-t border-line p-5 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="w-10 h-1 rounded-full bg-line mx-auto" aria-hidden="true" />
              <AppButton
                variant="ghost"
                size="sm"
                onClick={() => setIsMobileSheetOpen(false)}
                aria-label="Close day events panel"
              >
                <X className="w-4 h-4" />
              </AppButton>
            </div>
            {dayPanelContent}
          </div>
        </div>
      )}

      {/* VIEW 2: AGENDA VIEW */}
      {viewMode === 'agenda' && (
        <div className="space-y-6">
          {isError ? (
            <div className="p-8 rounded-[20px] bg-surface border border-danger/30 text-center space-y-3">
              <p className="text-sm font-semibold text-ink">Unable to load agenda.</p>
              <AppButton variant="secondary" size="sm" icon={RefreshCw} onClick={() => refetch()}>
                Retry
              </AppButton>
            </div>
          ) : isLoading ? (
            <div className="space-y-3 animate-pulse">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-32 rounded-[20px] bg-surface-2 border border-line" />
              ))}
            </div>
          ) : agendaGroups.length === 0 ? (
            <EmptyState
              icon={CalendarIcon}
              title={`No events in ${format(visibleMonth, 'MMMM yyyy')}`}
              description="Try switching scope to All events or browse upcoming campus events."
              actionLabel="Browse events"
              onAction={() => navigate('/events')}
            />
          ) : (
            agendaGroups.map((group) => (
              <div key={group.dayKey} className="space-y-3">
                <div className="flex items-center gap-2 border-b border-line pb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-primary">
                    {formatIstFullDate(dayKeyToDate(group.dayKey))}
                  </span>
                  <Badge variant="neutral" size="sm">
                    {group.events.length}
                  </Badge>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {group.events.map((evt) => (
                    <CalendarEventCard
                      key={evt.id}
                      event={evt}
                      role={effectiveRole}
                      serverNowMs={serverNowMs}
                      onCancelRegistration={handleCancelRegistration}
                      onAdminDecide={handleAdminDecide}
                      isCancellingId={isCancellingId}
                    />
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* VIEW 3: HISTORY ("the teachers asked" case + PDF Statement) */}
      {viewMode === 'history' && (
        <div className="space-y-6">
          {/* History Filter & Export Bar */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 p-4 rounded-[20px] bg-surface border border-line">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
              <AppSelect
                label="Academic Year"
                options={historyAcademicYears}
                value={historyYearFilter}
                onChange={(e, val) => setHistoryYearFilter(val ?? e?.target?.value ?? 'all')}
              />
              <Input
                label="Filter Attended Events"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search title or venue..."
              />
            </div>

            <AppButton
              variant="primary"
              size="md"
              icon={FileText}
              disabled={filteredHistory.length === 0}
              onClick={handleDownloadStatement}
            >
              Download activity statement (PDF)
            </AppButton>
          </div>

          {isErrorHistory ? (
            <div className="p-8 rounded-[20px] bg-surface border border-danger/30 text-center space-y-3">
              <p className="text-sm font-semibold text-ink">Unable to load attendance history.</p>
              <AppButton
                variant="secondary"
                size="sm"
                icon={RefreshCw}
                onClick={() => refetchHistory()}
              >
                Retry
              </AppButton>
            </div>
          ) : isLoadingHistory ? (
            <div className="space-y-3 animate-pulse">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-24 rounded-[20px] bg-surface-2 border border-line" />
              ))}
            </div>
          ) : filteredHistory.length === 0 ? (
            <EmptyState
              icon={Award}
              title="No Verified Attendance Yet"
              description="Attended events with verified QR or faculty check-in will appear here grouped by academic year."
              actionLabel="Browse events"
              onAction={() => navigate('/events')}
            />
          ) : (
            <div className="space-y-8">
              {Array.from(groupedHistory.entries()).map(([ayLabel, monthsMap]) => (
                <section key={ayLabel} className="space-y-4">
                  <div className="flex items-center justify-between border-b border-line pb-2">
                    <h3 className="font-serif text-xl font-bold text-ink">
                      Academic Year {ayLabel}
                    </h3>
                  </div>

                  {Array.from(monthsMap.entries()).map(([monthLabel, recs]) => (
                    <div key={monthLabel} className="space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                        {monthLabel} ({recs.length})
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {recs.map((rec) => (
                          <AppSpotlightCard key={rec.attendance_id || rec.event_id}>
                            <div className="space-y-3">
                              <div className="flex items-start justify-between gap-3">
                                <div className="space-y-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <Badge variant="success" size="sm">
                                      Verified Attendance
                                    </Badge>
                                    {rec.points_earned > 0 && (
                                      <Badge variant="primary" size="sm">
                                        +{rec.points_earned} pts
                                      </Badge>
                                    )}
                                  </div>
                                  <h4 className="font-serif font-bold text-base text-ink">
                                    {rec.title}
                                  </h4>
                                </div>
                              </div>

                              <div className="space-y-1 text-xs text-muted">
                                <p className="flex items-center gap-1.5">
                                  <CalendarIcon className="w-3.5 h-3.5 text-primary" />
                                  <span>{formatIstFullDate(rec.start_time)}</span>
                                </p>
                                <p className="flex items-center gap-1.5">
                                  <MapPin className="w-3.5 h-3.5 text-primary" />
                                  <span>{rec.venue_name || 'FXEC Campus'}</span>
                                </p>
                                {rec.speaker_name && (
                                  <p className="flex items-center gap-1.5">
                                    <Sparkles className="w-3.5 h-3.5 text-primary" />
                                    <span>
                                      {rec.speaker_name}
                                      {rec.speaker_company ? ` (${rec.speaker_company})` : ''}
                                    </span>
                                  </p>
                                )}
                              </div>

                              <div className="pt-2 border-t border-line flex flex-wrap items-center gap-2">
                                <Link to={`/student/events/${rec.event_id}`}>
                                  <AppButton variant="secondary" size="sm">
                                    View event
                                  </AppButton>
                                </Link>
                                {rec.certificate_code && (
                                  <Link to={`/verify/${rec.certificate_code}`}>
                                    <AppButton variant="primary" size="sm" icon={Award}>
                                      Certificate ({rec.certificate_code})
                                    </AppButton>
                                  </Link>
                                )}
                              </div>
                            </div>
                          </AppSpotlightCard>
                        ))}
                      </div>
                    </div>
                  ))}
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Admin Rejection Reason Modal */}
      <Modal
        isOpen={Boolean(rejectTargetEvent)}
        onClose={() => setRejectTargetEvent(null)}
        title={`Reject "${rejectTargetEvent?.title || ''}"`}
      >
        <form onSubmit={submitAdminRejection} className="space-y-4">
          <Textarea
            label="Rejection Reason"
            required
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Explain why this event proposal cannot be approved..."
          />
          <div className="flex items-center justify-end gap-2">
            <AppButton
              variant="secondary"
              size="sm"
              onClick={() => setRejectTargetEvent(null)}
            >
              Cancel
            </AppButton>
            <AppButton
              type="submit"
              variant="danger"
              size="sm"
              loading={isDecidingEvent}
              disabled={!rejectReason.trim() || isDecidingEvent}
            >
              Confirm Reject
            </AppButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
