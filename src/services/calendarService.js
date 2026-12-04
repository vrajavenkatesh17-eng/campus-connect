/**
 * Campus Connect — FXEC Autonomous Event Management System
 * Calendar & History Data Service with TanStack Query cache helpers (S-CAL).
 */

import { supabase, isSupabaseConfigured } from './supabase';
import { computeAcademicYear } from '../utils/calendarExport';

/**
 * Fetches events overlapping [fromIso, toIso] for 'mine' or 'all' scope via SECURITY DEFINER RPC,
 * with a clean resilient fallback if the migration RPC is not yet deployed.
 */
export async function fetchCalendarRange({
  fromIso,
  toIso,
  scope = 'mine',
  userId = null,
  role = 'visitor',
}) {
  if (!isSupabaseConfigured) return [];

  const { data, error } = await supabase.rpc('calendar_range', {
    p_from: fromIso,
    p_to: toIso,
    p_scope: scope,
  });

  if (!error && Array.isArray(data)) {
    return data;
  }

  const isMissingRpc =
    error &&
    (error.code === 'PGRST202' ||
      error.code === '42883' ||
      String(error.message || '').includes('Could not find the function'));

  if (error && !isMissingRpc) {
    throw error;
  }

  // Fallback query path when calendar_range RPC isn't yet available
  const now = Date.now();
  const isVisitor = !userId;

  if (scope === 'mine' && isVisitor) {
    return [];
  }

  let regsMap = new Map();
  let attendedSet = new Set();
  let certsMap = new Map();

  if (userId) {
    const [regsRes, attRes, certsRes] = await Promise.all([
      supabase
        .from('registrations')
        .select('event_id, status, queue_position')
        .eq('student_id', userId),
      supabase
        .from('attendance')
        .select('event_id')
        .eq('student_id', userId),
      supabase
        .from('certificates')
        .select('event_id, certificate_code')
        .eq('student_id', userId),
    ]);

    (regsRes.data || []).forEach((r) => regsMap.set(r.event_id, r));
    (attRes.data || []).forEach((a) => attendedSet.add(a.event_id));
    (certsRes.data || []).forEach((c) => certsMap.set(c.event_id, c.certificate_code));
  }

  let query = supabase
    .from('events')
    .select(`
      id, title, description, category, status, start_time, end_time,
      venue_id, custom_venue, poster_url, seat_capacity, registered_count, waiting_count,
      coordinator_id,
      venues(name, building),
      speakers(name, designation, company)
    `)
    .lte('start_time', toIso)
    .gte('end_time', fromIso)
    .order('start_time', { ascending: true });

  if (scope === 'all') {
    query = query.in('status', ['approved', 'completed']);
  } else if (role === 'coordinator' && userId) {
    query = query.eq('coordinator_id', userId);
  } else if (role === 'student' && userId) {
    const relevantIds = Array.from(new Set([...regsMap.keys(), ...attendedSet]));
    if (relevantIds.length === 0) return [];
    query = query.in('id', relevantIds);
  }

  const { data: eventsData, error: eventsErr } = await query;
  if (eventsErr) throw eventsErr;

  return (eventsData || []).map((e) => {
    const reg = regsMap.get(e.id);
    const attended = attendedSet.has(e.id);
    const endMs = e.end_time ? new Date(e.end_time).getTime() : new Date(e.start_time).getTime();
    const derivedStatus =
      e.status === 'approved' && endMs <= now ? 'completed' : e.status;

    let myStatus = null;
    if (attended) myStatus = 'attended';
    else if (e.status === 'cancelled' || reg?.status === 'cancelled') myStatus = 'cancelled';
    else if (e.status === 'pending' || e.status === 'draft') myStatus = 'pending_approval';
    else if (reg?.status === 'waitlisted') myStatus = 'waitlisted';
    else if (reg?.status === 'registered') {
      myStatus = derivedStatus === 'completed' ? 'missed' : 'registered';
    } else if ((role === 'coordinator' || role === 'admin') && e.coordinator_id === userId) {
      myStatus = 'coordinator_own';
    }

    return {
      id: e.id,
      title: e.title,
      description: e.description,
      category: e.category,
      status: derivedStatus,
      start_time: e.start_time,
      end_time: e.end_time,
      venue_id: e.venue_id,
      venue_name: e.venues?.name || e.custom_venue || 'FXEC Campus',
      venue_building: e.venues?.building || null,
      poster_url: e.poster_url,
      seat_capacity: e.seat_capacity,
      registered_count: e.registered_count || 0,
      waiting_count: e.waiting_count || 0,
      coordinator_id: e.coordinator_id,
      speaker_name: e.speakers?.name || null,
      speaker_designation: e.speakers?.designation || null,
      speaker_company: e.speakers?.company || null,
      my_status: myStatus,
      waitlist_position: reg?.queue_position || null,
      certificate_code: certsMap.get(e.id) || null,
      points_earned: 0,
    };
  });
}

/**
 * Fetches verified attended event history for the History view and Activity Statement PDF.
 */
export async function fetchAttendedHistory(userId, startMonth = 6) {
  if (!isSupabaseConfigured || !userId) return [];

  try {
    const { data, error } = await supabase.rpc('student_attended_history');
    if (!error && Array.isArray(data)) {
      return data;
    }
  } catch (err) {
    console.warn('student_attended_history RPC fallback triggered:', err);
  }

  const [attRes, certsRes, ptsRes] = await Promise.all([
    supabase
      .from('attendance')
      .select(`
        id, event_id, verified_at, method,
        event:event_id(
          id, title, category, start_time, end_time, custom_venue,
          venues(name),
          speakers(name, company)
        )
      `)
      .eq('student_id', userId)
      .order('verified_at', { ascending: false }),
    supabase
      .from('certificates')
      .select('event_id, certificate_code')
      .eq('student_id', userId),
    supabase
      .from('points_ledger')
      .select('event_id, points')
      .eq('student_id', userId),
  ]);

  if (attRes.error) throw attRes.error;

  const certMap = new Map((certsRes.data || []).map((c) => [c.event_id, c.certificate_code]));
  const ptsMap = new Map();
  (ptsRes.data || []).forEach((p) => {
    ptsMap.set(p.event_id, (ptsMap.get(p.event_id) || 0) + (p.points || 0));
  });

  return (attRes.data || [])
    .filter((row) => row.event)
    .map((row) => ({
      attendance_id: row.id,
      event_id: row.event_id,
      title: row.event.title,
      category: row.event.category,
      start_time: row.event.start_time,
      end_time: row.event.end_time,
      verified_at: row.verified_at,
      method: row.method,
      venue_name: row.event.venues?.name || row.event.custom_venue || 'FXEC Campus',
      speaker_name: row.event.speakers?.name || null,
      speaker_company: row.event.speakers?.company || null,
      certificate_code: certMap.get(row.event_id) || null,
      points_earned: ptsMap.get(row.event_id) || 0,
      academic_year: computeAcademicYear(row.event.start_time, startMonth),
    }))
    .sort((a, b) => new Date(b.start_time).getTime() - new Date(a.start_time).getTime());
}

/**
 * Optimistically patches all cached ['calendar-range'] queries and schedules invalidation.
 */
export function optimisticUpdateCalendarEvent(queryClient, eventId, patchFn) {
  if (!queryClient || !eventId) return;
  queryClient.setQueriesData({ queryKey: ['calendar-range'] }, (oldData) => {
    if (!Array.isArray(oldData)) return oldData;
    return oldData
      .map((item) => (item?.id === eventId ? patchFn(item) : item))
      .filter(Boolean);
  });
}

export function invalidateCalendarQueries(queryClient) {
  if (!queryClient) return;
  queryClient.invalidateQueries({ queryKey: ['calendar-range'] });
  queryClient.invalidateQueries({ queryKey: ['student-attended-history'] });
}
