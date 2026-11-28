import { useQuery } from '@tanstack/react-query';
import { supabase, isSupabaseConfigured } from '../services/supabase';
import seedGallery from '../assets/seed-gallery/seed.json';

function formatEventSubtitle(dateStr, venue) {
  let formattedDate = '';
  if (dateStr) {
    const d = new Date(dateStr);
    if (!Number.isNaN(d.getTime())) {
      formattedDate = d.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    }
  }
  const cleanVenue = venue || 'FXEC Campus';
  return formattedDate ? `${formattedDate} · ${cleanVenue}` : cleanVenue;
}

/**
 * Fetch items for FlexCarousel via public_gallery_carousel RPC
 */
async function fetchCarouselItems(period = null) {
  const collected = [];
  const seenUrls = new Set();

  const pushUnique = (item) => {
    if (!item?.src || seenUrls.has(item.src)) return;
    seenUrls.add(item.src);
    collected.push(item);
  };

  if (isSupabaseConfigured) {
    // 1. Try public_gallery_carousel RPC
    try {
      const { data, error } = await supabase.rpc('public_gallery_carousel', {
        p_period: period && period !== 'Latest' ? period : null,
        p_per_event_cap: 4,
        p_limit: 24,
      });

      if (!error && Array.isArray(data)) {
        data.forEach((row) => {
          pushUnique({
            id: row.id,
            src: row.src,
            alt: row.caption || row.title || 'Campus moment',
            title: row.title || 'Campus Event',
            subtitle: row.subtitle || 'FXEC Campus',
            caption: row.caption || '',
            eventId: row.event_id,
            photoDate: row.photo_date,
            featured: Boolean(row.featured),
            isNew: Boolean(row.is_new),
          });
        });
      }
    } catch (err) {
      console.warn('usePublicGallery: carousel RPC failed:', err);
    }

    // 2. Fallback to public_gallery RPC if carousel RPC not yet deployed or returned empty
    if (collected.length === 0) {
      try {
        const { data: galleryRows, error } = await supabase.rpc('public_gallery', {
          p_period: period && period !== 'Latest' ? period : null,
          p_limit: 24,
          p_offset: 0,
        });

        if (!error && Array.isArray(galleryRows)) {
          galleryRows.forEach((row) => {
            pushUnique({
              id: row.id,
              src: row.src,
              alt: row.caption || row.title || 'Campus moment',
              title: row.title || 'Campus Event',
              subtitle: row.subtitle || formatEventSubtitle(row.photo_date, 'FXEC Campus'),
              caption: row.caption || '',
              eventId: row.event_id,
              photoDate: row.photo_date,
              featured: Boolean(row.featured),
              isNew: Boolean(row.is_new),
            });
          });
        }
      } catch (err) {
        console.warn('usePublicGallery: fallback public_gallery RPC failed:', err);
      }
    }

    // 3. Fallback to direct query on event_photos or gallery_photos
    if (collected.length === 0) {
      try {
        const { data: directPhotos } = await supabase
          .from('event_photos')
          .select('id, storage_path, caption, event_id, created_at, events(id, title, start_time, event_date, custom_venue, venues(name))')
          .eq('status', 'approved')
          .order('created_at', { ascending: false })
          .limit(24);

        (directPhotos || []).forEach((row) => {
          pushUnique({
            id: row.id,
            src: row.storage_path,
            alt: row.caption || row.events?.title || 'Campus moment',
            title: row.events?.title || 'Campus Event',
            subtitle: formatEventSubtitle(
              row.events?.event_date || row.events?.start_time,
              row.events?.venues?.name || row.events?.custom_venue
            ),
            caption: row.caption || '',
            eventId: row.event_id,
            photoDate: row.events?.event_date || row.events?.start_time,
            featured: false,
            isNew: false,
          });
        });
      } catch (err) {
        console.warn('usePublicGallery: fallback direct photos query failed:', err);
      }
    }

    // 4. If fewer than 5 real items: supplement with completed event posters
    if (collected.length < 5) {
      try {
        const { data: pastEvents, error: pastErr } = await supabase.rpc('public_past_events', {
          limit_count: 24,
        });

        if (!pastErr && Array.isArray(pastEvents)) {
          pastEvents.forEach((evt) => {
            if (evt.poster_url) {
              pushUnique({
                id: `poster-${evt.id}`,
                src: evt.poster_url,
                alt: `${evt.title} event poster`,
                title: evt.title,
                subtitle: formatEventSubtitle(evt.event_date || evt.start_time, 'FXEC Campus'),
                caption: evt.public_summary || '',
                eventId: evt.id,
                photoDate: evt.event_date || evt.start_time,
                isPoster: true,
              });
            }
          });
        }
      } catch (err) {
        console.warn('usePublicGallery: failed to fetch public_past_events posters:', err);
      }
    }
  }

  // 5. If still fewer than 5 items: append seed images (never leave fewer than 5)
  if (collected.length < 5 && Array.isArray(seedGallery)) {
    seedGallery.forEach((seed) => {
      pushUnique({
        id: seed.id,
        src: seed.src,
        alt: seed.alt || seed.title,
        title: seed.title,
        subtitle: seed.subtitle,
        caption: seed.alt || '',
        isSeed: true,
      });
    });
  }

  return collected.slice(0, 24);
}

/**
 * Fetch academic periods for chips
 */
async function fetchGalleryPeriods() {
  if (!isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase.rpc('public_gallery_periods');
    if (!error && Array.isArray(data)) {
      return data;
    }
  } catch (err) {
    console.warn('fetchGalleryPeriods RPC error:', err);
  }
  return [];
}

/**
 * Hook for FlexCarousel MomentsSection
 * Stale time 5 minutes, refetchOnWindowFocus: true
 */
export function usePublicGallery(period = null) {
  return useQuery({
    queryKey: ['public-gallery-carousel', period],
    queryFn: () => fetchCarouselItems(period),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
  });
}

/**
 * Hook for academic year period chips
 * Stale time 5 minutes, refetchOnWindowFocus: true
 */
export function usePublicGalleryPeriods() {
  return useQuery({
    queryKey: ['public-gallery-periods'],
    queryFn: fetchGalleryPeriods,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
  });
}

/**
 * Public function to request photo removal
 */
export async function requestPhotoRemoval(photoId, reason, email = null) {
  if (!isSupabaseConfigured || !photoId || !reason) {
    throw new Error('Photo ID and removal reason are required.');
  }

  const { data, error } = await supabase.rpc('request_photo_removal', {
    p_photo_id: photoId,
    p_reason: reason,
    p_contact_email: email || null,
  });

  if (error) throw error;
  return data;
}
