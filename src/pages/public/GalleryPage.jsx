import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Images, Calendar, Filter, RefreshCw } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../services/supabase';
import seedGallery from '../../assets/seed-gallery/seed.json';
import Masonry from '../../components/ui/Masonry/Masonry';
import AppSelect from '../../components/app/AppSelect';
import AppButton from '../../components/app/AppButton';
import EmptyState from '../../components/common/EmptyState';
import Spinner from '../../components/common/Spinner';
import PageHeader from '../../components/common/PageHeader';
import { PageEnter } from '../../components/motion';
import { usePublicGalleryPeriods } from '../../hooks/usePublicGallery';

function formatEventDate(dateStr, venue) {
  let formatted = '';
  if (dateStr) {
    const d = new Date(dateStr);
    if (!Number.isNaN(d.getTime())) {
      formatted = d.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    }
  }
  return formatted ? `${formatted} · ${venue || 'FXEC Campus'}` : venue || 'FXEC Campus';
}

const MONTHS = [
  { value: 'all', label: 'All Months' },
  { value: '1', label: 'January' },
  { value: '2', label: 'February' },
  { value: '3', label: 'March' },
  { value: '4', label: 'April' },
  { value: '5', label: 'May' },
  { value: '6', label: 'June' },
  { value: '7', label: 'July' },
  { value: '8', label: 'August' },
  { value: '9', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

export default function GalleryPage() {
  const { data: periodsData = [] } = usePublicGalleryPeriods();

  const [selectedPeriod, setSelectedPeriod] = useState('all');
  const [selectedMonth, setSelectedMonth] = useState('all');
  const [selectedEventId, setSelectedEventId] = useState('all');
  const [pageSize, setPageSize] = useState(24);

  const { data: rawItems = [], isLoading, refetch, isFetching } = useQuery({
    queryKey: ['public-gallery-full', selectedPeriod, selectedMonth, selectedEventId, pageSize],
    queryFn: async () => {
      const collected = [];
      const seen = new Set();

      const pushUnique = (item) => {
        if (!item?.src || seen.has(item.src)) return;
        seen.add(item.src);
        collected.push(item);
      };

      if (isSupabaseConfigured) {
        const periodParam = selectedPeriod !== 'all' ? selectedPeriod : null;
        const monthParam = selectedMonth !== 'all' ? parseInt(selectedMonth, 10) : null;
        const eventParam = selectedEventId !== 'all' ? selectedEventId : null;

        try {
          const { data, error } = await supabase.rpc('public_gallery', {
            p_period: periodParam,
            p_event_id: eventParam,
            p_month: monthParam,
            p_limit: pageSize,
            p_offset: 0,
          });

          if (!error && Array.isArray(data)) {
            data.forEach((row) => {
              pushUnique({
                id: row.id,
                src: row.src,
                alt: row.caption || row.title || 'Campus moment photo',
                title: row.title || 'Campus Moment',
                subtitle: row.subtitle || formatEventDate(row.photo_date, 'FXEC Campus'),
                caption: row.caption || '',
                eventId: row.event_id,
                photoDate: row.photo_date,
                featured: Boolean(row.featured),
                isNew: Boolean(row.is_new),
              });
            });
          } else {
            // Legacy query fallback
            let query = supabase
              .from('event_photos')
              .select('id, storage_path, caption, event_id, created_at, events(id, title, start_time, event_date, custom_venue, venues(name))')
              .eq('status', 'approved')
              .order('created_at', { ascending: false })
              .limit(pageSize);

            if (eventParam) {
              query = query.eq('event_id', eventParam);
            }

            const { data: directData } = await query;
            (directData || []).forEach((row) => {
              const dt = row.events?.event_date || row.events?.start_time;
              const m = dt ? new Date(dt).getMonth() + 1 : null;
              if (monthParam && m !== monthParam) return;
              pushUnique({
                id: row.id,
                src: row.storage_path,
                alt: row.caption || row.events?.title || 'Campus moment photo',
                title: row.events?.title || 'Campus Moment',
                subtitle: formatEventDate(dt, row.events?.venues?.name || row.events?.custom_venue),
                caption: row.caption || '',
                eventId: row.event_id,
                photoDate: dt,
                featured: false,
                isNew: false,
              });
            });
          }
        } catch (err) {
          console.warn('GalleryPage fetch error:', err);
        }

        // Supplement with completed event posters if fewer than 5 photos and no filters active
        if (collected.length < 5 && selectedPeriod === 'all' && selectedMonth === 'all' && selectedEventId === 'all') {
          try {
            const { data: pastEvents } = await supabase.rpc('public_past_events', { limit_count: 24 });
            (pastEvents || []).forEach((evt) => {
              if (evt.poster_url) {
                const dt = evt.event_date || evt.start_time;
                pushUnique({
                  id: `poster-${evt.id}`,
                  src: evt.poster_url,
                  alt: `${evt.title} poster`,
                  title: evt.title,
                  subtitle: formatEventDate(dt, 'FXEC Campus'),
                  caption: evt.public_summary || '',
                  eventId: evt.id,
                  photoDate: dt,
                  featured: false,
                  isNew: false,
                });
              }
            });
          } catch {
            // ignore
          }
        }
      }

      // If still fewer than 5 and unfiltered, supplement with seed gallery
      if (collected.length < 5 && selectedPeriod === 'all' && selectedMonth === 'all' && selectedEventId === 'all' && Array.isArray(seedGallery)) {
        seedGallery.forEach((seed) => {
          pushUnique({
            id: seed.id,
            src: seed.src,
            alt: seed.alt || seed.title,
            title: seed.title,
            subtitle: seed.subtitle,
            caption: seed.alt || '',
            featured: false,
            isNew: false,
          });
        });
      }

      return collected;
    },
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
  });

  // Fetch filterable events list
  const { data: eventOptions = [] } = useQuery({
    queryKey: ['public-gallery-events-filter'],
    queryFn: async () => {
      if (!isSupabaseConfigured) return [];
      const { data } = await supabase
        .from('events')
        .select('id, title, start_time')
        .in('status', ['approved', 'completed'])
        .order('start_time', { ascending: false })
        .limit(50);
      return data || [];
    },
    staleTime: 10 * 60 * 1000,
  });

  const eventSelectOptions = useMemo(() => {
    const base = [{ value: 'all', label: 'All Campus Events' }];
    if (Array.isArray(eventOptions)) {
      eventOptions.forEach((e) => {
        if (e && e.id && e.title) {
          base.push({ value: e.id, label: e.title });
        }
      });
    }
    return base;
  }, [eventOptions]);

  const periodSelectOptions = useMemo(() => {
    const base = [{ value: 'all', label: 'All Academic Years' }];
    if (Array.isArray(periodsData)) {
      periodsData.forEach((p) => {
        if (p && p.period) {
          base.push({ value: p.period, label: `AY ${p.period} (${p.photo_count || 0})` });
        }
      });
    }
    return base;
  }, [periodsData]);

  const hasMore = rawItems.length >= pageSize;

  return (
    <PageEnter className="min-h-dvh bg-bg py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-line">
          <PageHeader
            title="Campus Moments Gallery"
            subtitle="Verified event photography and highlights approved across Francis Xavier Engineering College."
            badge="FXEC Institutional Archive"
            variant="public"
            className="mb-0 flex-1 min-w-0"
          />

          {/* Academic Year, Month, and Event Filters */}
          <div className="w-full lg:w-auto flex flex-wrap items-center gap-3 pb-2 lg:pb-0 min-w-0">
            <div className="w-full sm:w-44 min-w-0">
              <AppSelect
                value={selectedPeriod}
                onChange={(e, val) => {
                  setSelectedPeriod(val !== undefined ? val : (e?.target?.value ?? e));
                  setPageSize(24);
                }}
                options={periodSelectOptions}
                aria-label="Filter by academic year"
              />
            </div>
            <div className="w-full sm:w-36 min-w-0">
              <AppSelect
                value={selectedMonth}
                onChange={(e, val) => {
                  setSelectedMonth(val !== undefined ? val : (e?.target?.value ?? e));
                  setPageSize(24);
                }}
                options={MONTHS}
                aria-label="Filter by month"
              />
            </div>
            <div className="w-full sm:w-48 min-w-0">
              <AppSelect
                value={selectedEventId}
                onChange={(e, val) => {
                  setSelectedEventId(val !== undefined ? val : (e?.target?.value ?? e));
                  setPageSize(24);
                }}
                options={eventSelectOptions}
                aria-label="Filter by event"
              />
            </div>
            <AppButton
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              onClick={() => refetch()}
              aria-label="Refresh gallery"
            >
              Refresh
            </AppButton>
          </div>
        </div>

        {/* Masonry Grid */}
        {isLoading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3">
            <Spinner size="lg" />
            <p className="text-xs text-muted">Loading verified campus moments...</p>
          </div>
        ) : rawItems.length === 0 ? (
          <EmptyState
            icon={Filter}
            title="No Moments Match Filters"
            description="No approved photos matched your selected academic year, month, or event filter."
            action={
              (selectedPeriod !== 'all' || selectedMonth !== 'all' || selectedEventId !== 'all') && (
                <AppButton
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSelectedPeriod('all');
                    setSelectedMonth('all');
                    setSelectedEventId('all');
                  }}
                >
                  Reset Filters
                </AppButton>
              )
            }
          />
        ) : (
          <Masonry
            items={rawItems}
            onPhotoRemoved={() => refetch()}
          />
        )}

        {/* Load 24 at a time */}
        {hasMore && (
          <div className="flex justify-center pt-4">
            <AppButton
              variant="secondary"
              size="md"
              icon={Calendar}
              onClick={() => setPageSize((prev) => prev + 24)}
              isLoading={isFetching}
            >
              Load 24 more moments
            </AppButton>
          </div>
        )}
      </div>
    </PageEnter>
  );
}
