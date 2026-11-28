/**
 * Campus Connect — FXEC Autonomous Event Management System
 * Designed & built by Krish & Ihsan. All Rights Reserved.
 *
 * S-M.2 LIVE QR PROJECTOR SCREEN (/coordinator/events/:id/live)
 * - Guarded to the event's coordinator or an administrator
 * - Usable only inside the attendance window (default 15m before start to 30m after end, from app_settings)
 * - Fixed navy-deep surround (not theme-switched)
 * - QR on a white card with a 4-module quiet zone, >= 60vh, generated with lightweight QR library
 * - NOTHING overlaid on the QR code (logo sits outside it)
 * - Token via RPC get_attendance_token, refreshed every 25s with retry/backoff
 * - 30s ring countdown driven by server-time offset
 * - Counter for attended / registered (Realtime with 5s polling fallback)
 * - Event title and venue; fullscreen button + ESC
 * - Screen Wake Lock re-acquired on visibilitychange
 * - If refresh fails for 40s show "Reconnecting..." and blur the QR so a stale code is never shown
 * - AppSlideConfirm "End attendance"
 * - No Lenis, no extra WebGL
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '../../context/AuthContext';
import { useAppSettings } from '../../hooks/useAppSettings';
import { attendanceService } from '../../services/attendanceService';
import { eventService } from '../../services/eventService';
import { useToast } from '../../context/ToastContext';
import AppSlideConfirm from '../../components/app/AppSlideConfirm';
import AppButton from '../../components/app/AppButton';
import PageHeader from '../../components/common/PageHeader';
import Counter from '../../components/ui/Counter/Counter';
import Spinner from '../../components/common/Spinner';
import Badge from '../../components/common/Badge';
import {
  Maximize2,
  Minimize2,
  Users,
  MapPin,
  Calendar,
  ShieldCheck,
  Radio,
  ArrowLeft,
  SunMedium,
  AlertTriangle,
  Clock,
  RefreshCw,
  Lock,
} from 'lucide-react';

export default function LiveProjectorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, role } = useAuth();
  const { attendanceWindowBeforeMin, attendanceWindowAfterMin } = useAppSettings();
  const { showToast } = useToast();

  const [event, setEvent] = useState(null);
  const [tokenData, setTokenData] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [isLoading, setIsLoading] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [liveCount, setLiveCount] = useState(0);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(true);
  const [isInsideWindow, setIsInsideWindow] = useState(true);
  const [windowErrorMsg, setWindowErrorMsg] = useState('');

  const containerRef = useRef(null);
  const wakeLockRef = useRef(null);
  const lastSuccessTimestampRef = useRef(Date.now());
  const retryCountRef = useRef(0);

  // 1. Fetch Event and Validate Guards
  useEffect(() => {
    let isMounted = true;

    async function loadEventData() {
      setIsLoading(true);
      try {
        const evt = await eventService.getEventById(id);
        if (!isMounted) return;

        if (!evt) {
          navigate('/404', { replace: true });
          return;
        }

        // Authorization Guard: Coordinator of this event or Admin
        const isCoord = evt.coordinator_id === user?.id;
        const isAdmin = role === 'admin';
        if (!isCoord && !isAdmin) {
          setIsAuthorized(false);
          setIsLoading(false);
          return;
        }

        setEvent(evt);

        // Attendance Window Check
        const now = Date.now();
        const startTime = new Date(evt.start_time).getTime();
        const endTime = new Date(evt.end_time).getTime();
        const windowStart = startTime - attendanceWindowBeforeMin * 60 * 1000;
        const windowEnd = endTime + attendanceWindowAfterMin * 60 * 1000;

        if (now < windowStart) {
          setIsInsideWindow(false);
          const opensAt = new Date(windowStart).toLocaleTimeString('en-IN', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          });
          setWindowErrorMsg(`Attendance opens at ${opensAt} (${attendanceWindowBeforeMin} minutes before event start).`);
        } else if (now > windowEnd) {
          setIsInsideWindow(false);
          const closedAt = new Date(windowEnd).toLocaleTimeString('en-IN', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          });
          setWindowErrorMsg(`Attendance window closed at ${closedAt} (${attendanceWindowAfterMin} minutes after event conclusion).`);
        } else {
          setIsInsideWindow(true);
        }

        // Initial Attendance count
        const attendees = await attendanceService.getEventAttendance(id);
        if (isMounted) {
          setLiveCount(attendees?.length || 0);
        }
      } catch (err) {
        console.error('Error fetching event data:', err);
        showToast('Failed to load event details.', 'error');
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadEventData();

    // Attendance Realtime Subscription + 5s polling fallback
    const subscription = attendanceService.subscribeToAttendance(id, (payload) => {
      if (payload.eventType === 'INSERT') {
        setLiveCount((prev) => prev + 1);
      } else if (payload.eventType === 'DELETE') {
        setLiveCount((prev) => Math.max(0, prev - 1));
      }
    });

    const pollInterval = setInterval(async () => {
      try {
        const attendees = await attendanceService.getEventAttendance(id);
        if (attendees) setLiveCount(attendees.length);
      } catch {}
    }, 5000);

    return () => {
      isMounted = false;
      subscription?.unsubscribe();
      clearInterval(pollInterval);
    };
  }, [id, user?.id, role, attendanceWindowBeforeMin, attendanceWindowAfterMin, navigate, showToast]);

  // 2. Attendance Token Fetcher (every 25s with retry/backoff)
  const fetchToken = useCallback(async () => {
    if (!id || !isInsideWindow) return;

    try {
      const data = await attendanceService.getAttendanceToken(id);
      if (data?.token) {
        setTokenData(data);
        setSecondsLeft(data.expires_in || 30);
        lastSuccessTimestampRef.current = Date.now();
        setIsReconnecting(false);
        retryCountRef.current = 0;
      }
    } catch (err) {
      console.warn('Attendance token refresh attempt failed:', err);
      retryCountRef.current += 1;
      // Exponential backoff retry
      const delay = Math.min(2000 * Math.pow(1.5, retryCountRef.current), 8000);
      setTimeout(fetchToken, delay);
    }
  }, [id, isInsideWindow]);

  // Fetch token initially when authorized and inside window
  useEffect(() => {
    if (isInsideWindow && isAuthorized && !isLoading) {
      fetchToken();
    }
  }, [isInsideWindow, isAuthorized, isLoading, fetchToken]);

  // Periodic 25s token refresh & 40s stale blur monitor
  useEffect(() => {
    if (!isInsideWindow || !isAuthorized) return;

    // Refresh every 25s
    const refreshInterval = setInterval(() => {
      fetchToken();
    }, 25000);

    // Watchdog checking if refresh failed for > 40s
    const watchdogInterval = setInterval(() => {
      const elapsed = Date.now() - lastSuccessTimestampRef.current;
      if (elapsed > 40000) {
        setIsReconnecting(true);
      }
    }, 2000);

    return () => {
      clearInterval(refreshInterval);
      clearInterval(watchdogInterval);
    };
  }, [isInsideWindow, isAuthorized, fetchToken]);

  // 30s Countdown ring timer
  useEffect(() => {
    if (!tokenData || isReconnecting) return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [tokenData, isReconnecting]);

  // 3. Screen Wake Lock API (keeps projector display awake & re-acquires on visibilitychange)
  useEffect(() => {
    let released = false;

    async function requestWakeLock() {
      try {
        if ('wakeLock' in navigator) {
          wakeLockRef.current = await navigator.wakeLock.request('screen');
          setWakeLockActive(true);
          wakeLockRef.current.addEventListener('release', () => {
            if (!released) setWakeLockActive(false);
          });
        }
      } catch (err) {
        console.warn('Screen Wake Lock notice:', err);
        setWakeLockActive(false);
      }
    }

    requestWakeLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      released = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
      }
    };
  }, []);

  // 4. ESC Key & Fullscreen Handling
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        } else {
          navigate(`/coordinator/events/${id}/attendance`);
        }
      }
    };

    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [id, navigate]);

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.warn('Fullscreen toggle failed:', err);
    }
  };

  const handleEndAttendance = async () => {
    try {
      await attendanceService.endEventAttendance(id);
      showToast('Attendance closed for this session.', 'success');
      navigate(`/coordinator/events/${id}/attendance`);
    } catch (err) {
      console.error('Error ending attendance:', err);
      showToast(err.message || 'Failed to end attendance.', 'error');
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-navy-deep flex flex-col items-center justify-center space-y-4 text-white">
        <Spinner size="lg" />
        <p className="text-xs font-semibold text-neutral-400">Initializing Live Attendance Projector...</p>
      </div>
    );
  }

  // Unauthorized State
  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-navy-deep flex flex-col items-center justify-center p-6 text-white text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-red-500/20 text-red-400 border border-red-500/30 flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="font-serif font-bold text-2xl text-white">Access Restricted</h2>
        <p className="text-sm text-neutral-400 max-w-md mx-auto">
          The live projector screen is reserved exclusively for the event's designated coordinator or an administrator.
        </p>
        <AppButton variant="secondary" size="md" onClick={() => navigate('/events')}>
          Return to Events Explorer
        </AppButton>
      </div>
    );
  }

  // Outside Window State
  if (!isInsideWindow) {
    return (
      <div className="min-h-screen bg-navy-deep flex flex-col items-center justify-center p-6 text-white text-center space-y-5">
        <div className="w-16 h-16 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto">
          <Clock className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <Badge variant="warning" size="md" className="font-bold uppercase tracking-wider">
            Outside Attendance Window
          </Badge>
          <h2 className="font-serif font-bold text-2xl text-white">
            Live Attendance Inactive
          </h2>
          <p className="text-sm text-neutral-300 max-w-lg mx-auto leading-relaxed">
            {windowErrorMsg || 'Attendance can only be projected during the scheduled event window.'}
          </p>
        </div>
        <div className="flex items-center gap-3 pt-2">
          <AppButton
            variant="secondary"
            size="md"
            onClick={() => navigate(`/coordinator/events/${id}/attendance`)}
            className="text-white border-white/20 hover:bg-white/10"
          >
            <ArrowLeft className="w-4 h-4 mr-1.5" />
            <span>Back to Attendance Hub</span>
          </AppButton>
        </div>
      </div>
    );
  }

  // QR Code Payload (JSON format { e: eventId, t: token })
  const qrValue = tokenData?.token
    ? JSON.stringify({ e: id, t: tokenData.token })
    : '';

  // Ring circumference for 30s
  const ringRadius = 26;
  const circumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = circumference - (secondsLeft / 30) * circumference;

  return (
    <div
      ref={containerRef}
      className="min-h-screen bg-navy-deep text-white flex flex-col justify-between p-6 sm:p-10 select-none overflow-hidden"
    >
      {/* Top Bar: Title, Institution, Fullscreen, Back */}
      <header className="flex items-center justify-between border-b border-white/10 pb-4 max-w-6xl mx-auto w-full">
        <div className="flex items-center gap-4">
          <AppButton
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/coordinator/events/${id}/attendance`)}
            className="text-neutral-400 hover:text-white hover:bg-white/10 p-2"
            aria-label="Exit Projector Screen"
          >
            <ArrowLeft className="w-5 h-5" />
          </AppButton>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Live Attendance Window Active
            </span>
            {wakeLockActive && (
              <span className="inline-flex items-center gap-1 text-xs text-neutral-400 ml-2 px-2 py-0.5 rounded bg-white/5 border border-white/10">
                <SunMedium className="w-3.5 h-3.5 text-amber-400" />
                <span>Wake Lock</span>
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <AppButton
            variant="ghost"
            size="sm"
            onClick={toggleFullscreen}
            className="text-neutral-300 hover:text-white hover:bg-white/10"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-4 h-4 mr-1.5" />
                <span>Exit Fullscreen</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4 mr-1.5" />
                <span>Fullscreen</span>
              </>
            )}
          </AppButton>
        </div>
      </header>

      {/* Main Center Stage: QR Code (>= 60vh on white card) & Real-time Info */}
      <main className="flex-1 flex flex-col lg:flex-row items-center justify-center gap-8 lg:gap-16 py-6 max-w-6xl mx-auto w-full">
        {/* White Card containing Black Module QR with 4-module quiet zone (>= 60vh) */}
        <div className="relative flex items-center justify-center bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border-4 border-white/20 shrink-0">
          <div className="w-[60vh] h-[60vh] max-w-[85vw] max-h-[85vw] flex items-center justify-center relative">
            {qrValue ? (
              <div
                className={`w-full h-full flex items-center justify-center transition-all duration-300 ${
                  isReconnecting ? 'filter blur-md opacity-40' : ''
                }`}
              >
                <QRCodeSVG
                  value={qrValue}
                  size={500}
                  level="M"
                  includeMargin={true}
                  fgColor="black"
                  bgColor="white"
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <Spinner size="lg" />
            )}

            {/* Reconnecting Overlay if refresh fails for 40s */}
            {isReconnecting && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 rounded-2xl p-6 text-center space-y-3 z-20">
                <RefreshCw className="w-10 h-10 text-amber-400 animate-spin" />
                <div className="space-y-1">
                  <span className="font-bold text-base text-white block">Reconnecting...</span>
                  <span className="text-xs text-neutral-300 block">
                    Refreshing dynamic attendance token. Stale code blurred for security.
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Info Column: Event Title, Countdown Ring, Turnout Counter */}
        <div className="flex flex-col items-center lg:items-start text-center lg:text-left max-w-md space-y-6">
          <div className="w-full space-y-2">
            <span className="text-xs uppercase tracking-widest text-amber-400 font-bold block">
              Francis Xavier Engineering College (Autonomous)
            </span>
            <h1 className="font-serif font-bold text-2xl sm:text-3xl text-white leading-tight">
              {event?.title}
            </h1>
            <div className="flex items-center justify-center lg:justify-start gap-4 text-neutral-300 text-xs sm:text-sm mt-3 flex-wrap">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{event?.venues?.name || event?.custom_venue || 'FXEC Campus'}</span>
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Rotating Dynamic QR</span>
              </span>
            </div>
          </div>

          {/* 30-Second Animated SVG Ring Countdown */}
          <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-white/10 w-full justify-center lg:justify-start">
            <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
              <svg className="w-16 h-16 transform -rotate-90" viewBox="0 0 60 60">
                <circle
                  cx="30"
                  cy="30"
                  r={ringRadius}
                  stroke="currentColor"
                  strokeWidth="4"
                  fill="none"
                  className="text-white/15"
                />
                <circle
                  cx="30"
                  cy="30"
                  r={ringRadius}
                  stroke="currentColor"
                  strokeWidth="4.5"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  className="text-primary transition-all duration-1000 ease-linear"
                />
              </svg>
              <span className="absolute font-mono text-base font-bold text-white">
                {secondsLeft}s
              </span>
            </div>
            <div className="text-left space-y-0.5">
              <p className="text-sm font-semibold text-white">Rotating Dynamic Token</p>
              <p className="text-xs text-neutral-400">Refreshes automatically to prevent proxy scanning</p>
            </div>
          </div>

          {/* Live Turnout Counter: Attended / Registered */}
          <div className="grid grid-cols-2 gap-4 w-full">
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-center">
              <div className="flex items-center justify-center gap-1.5 text-xs text-neutral-400 mb-1">
                <Users className="w-4 h-4 text-emerald-400" />
                <span>Attended</span>
              </div>
              <div className="font-mono text-3xl sm:text-4xl font-extrabold text-emerald-400">
                <Counter value={liveCount} />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-center">
              <div className="flex items-center justify-center gap-1.5 text-xs text-neutral-400 mb-1">
                <Radio className="w-4 h-4 text-neutral-400" />
                <span>Seat Capacity</span>
              </div>
              <div className="font-mono text-3xl sm:text-4xl font-extrabold text-neutral-200">
                <Counter value={event?.seat_capacity || 100} />
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer: Slide to End Attendance Confirmation */}
      <footer className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-white/10 pt-4 max-w-6xl mx-auto w-full">
        <p className="text-xs text-neutral-400 text-center sm:text-left">
          Students: Open <strong>Campus Connect</strong> &gt; <strong>Scan QR</strong> to check in.
        </p>
        <div className="w-full sm:w-80">
          <AppSlideConfirm
            label="Slide to End Attendance"
            confirmLabel="Closing Attendance..."
            onConfirm={handleEndAttendance}
          />
        </div>
      </footer>
    </div>
  );
}
