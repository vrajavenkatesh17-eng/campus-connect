/**
 * Campus Connect — FXEC Autonomous Event Management System
 * Hook: useAppSettings
 * Centralized platform settings cache backed by TanStack Query.
 * Provides live app_settings values with institutional seed fallbacks per S-L & S-M specifications.
 */

import { useQuery } from '@tanstack/react-query';
import { supabase, isSupabaseConfigured } from '../services/supabase';

export const SEED_APP_SETTINGS = {
  college_address:
    'Francis Xavier Engineering College, 103/G2, Bypass Road, Vannarpettai, Tirunelveli - 627003, Tamil Nadu, India',
  college_phone: '0462-2502283',
  support_email: 'principal@francisxavier.ac.in',
  principal_name: 'Dr. V. Velmurugan',
  coordinator_title: 'Faculty Coordinator',
  maintenance_mode: false,
  terms_version: '1.0.0',
  privacy_version: '1.0.0',
  event_types: [
    'Guest Lecture',
    'Technical Workshop',
    'Symposium',
    'Hackathon',
    'Conference',
    'Hands-on Training',
    'Webinar',
  ],
  attendance_window_before_min: 15,
  attendance_window_after_min: 30,
  register_number_pattern: '^[0-9]{12}$',
};

async function fetchAppSettings() {
  if (!isSupabaseConfigured) return SEED_APP_SETTINGS;

  const { data, error } = await supabase.from('app_settings').select('key, value');
  if (error || !data) {
    console.warn('Failed to load app_settings, using institutional seed values:', error?.message);
    return SEED_APP_SETTINGS;
  }

  const map = { ...SEED_APP_SETTINGS };
  for (const item of data) {
    if (item.key && item.value !== undefined) {
      let val = item.value;
      if (typeof val === 'string') {
        try {
          val = JSON.parse(val);
        } catch {}
      }
      map[item.key] = val;
    }
  }

  return map;
}

export function useAppSettings() {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['app_settings'],
    queryFn: fetchAppSettings,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
    initialData: SEED_APP_SETTINGS,
  });

  return {
    settings: data || SEED_APP_SETTINGS,
    isLoading,
    refetch,
    // Convenient direct accessors
    collegeAddress: data?.college_address || SEED_APP_SETTINGS.college_address,
    collegePhone: data?.college_phone || SEED_APP_SETTINGS.college_phone,
    supportEmail: data?.support_email || SEED_APP_SETTINGS.support_email,
    principalName: data?.principal_name || SEED_APP_SETTINGS.principal_name,
    coordinatorTitle: data?.coordinator_title || SEED_APP_SETTINGS.coordinator_title,
    maintenanceMode: Boolean(data?.maintenance_mode),
    termsVersion: data?.terms_version || SEED_APP_SETTINGS.terms_version,
    privacyVersion: data?.privacy_version || SEED_APP_SETTINGS.privacy_version,
    eventTypes: data?.event_types || SEED_APP_SETTINGS.event_types,
    attendanceWindowBeforeMin: Number(data?.attendance_window_before_min || 15),
    attendanceWindowAfterMin: Number(data?.attendance_window_after_min || 30),
    registerNumberPattern: data?.register_number_pattern || SEED_APP_SETTINGS.register_number_pattern,
  };
}
