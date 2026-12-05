import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Sparkles, ChevronDown, Calendar, MapPin, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import BlurText from '../ui/BlurText/BlurText';
import AppButton from '../app/AppButton';
import { Reveal } from '../motion/Reveal';
import { usePublicGallery } from '../../hooks/usePublicGallery';

/**
 * S-C2 (c) HIGHLIGHTS: Accordion Gallery
 * One panel per event category or year, using the best approved photo of each.
 * Keyboard accessible (Enter/Space, Tab, aria-expanded).
 * Hides completely when there is no real data.
 */
export default function HighlightsSection({ className = '' }) {
  const { data: items = [], isLoading } = usePublicGallery();
  const [activeId, setActiveId] = useState(null);

  // Group items by year or category
  const groups = useMemo(() => {
    if (!items || items.length === 0) return [];

    const grouped = {};
    items.forEach((item) => {
      let groupKey = 'Academic Highlights';
      if (item.eventDate) {
        const yr = new Date(item.eventDate).getFullYear();
        if (!Number.isNaN(yr)) groupKey = `Batch & Academic Year ${yr}`;
      } else if (item.title) {
        groupKey = item.title;
      }

      if (!grouped[groupKey]) {
        grouped[groupKey] = item;
      }
    });

    return Object.entries(grouped).map(([label, item], idx) => ({
      id: `highlight-${idx}`,
      label,
      item,
    })).slice(0, 5);
  }, [items]);

  // Set default active panel once loaded
  React.useEffect(() => {
    if (groups.length > 0 && activeId === null) {
      setActiveId(groups[0].id);
    }
  }, [groups, activeId]);

  // Strict rule: Hide when no real data
  if (!isLoading && groups.length === 0) {
    return null;
  }

  return (
    <section
      data-motion="highlights-section"
      className={`py-16 sm:py-24 border-t border-line ${className}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <Reveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Curated Milestones</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
                <BlurText
                  text="Campus Highlights Archive"
                  delay={45}
                  animateBy="words"
                  direction="top"
                />
              </h2>
              <p className="text-sm text-muted max-w-xl">
                Expanded photo panels capturing landmark achievements and flagship symposiums across FXEC.
              </p>
            </div>

            <Link to="/gallery" className="shrink-0">
              <AppButton variant="secondary" size="sm" iconRight={ArrowRight}>
                Explore Full Archive
              </AppButton>
            </Link>
          </div>
        </Reveal>

        {/* Accordion Gallery Panels */}
        <div className="space-y-3" role="region" aria-label="Campus Highlights Accordion">
          {groups.map((group) => {
            const isOpen = activeId === group.id;
            const photo = group.item;

            return (
              <div
                key={group.id}
                className="rounded-[18px] border border-line bg-surface overflow-hidden shadow-xs transition-colors"
              >
                {/* Accordion Header Row */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setActiveId(isOpen ? null : group.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveId(isOpen ? null : group.id);
                    }
                  }}
                  aria-expanded={isOpen}
                  className="w-full px-5 py-4 flex items-center justify-between text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-primary transition-colors hover:bg-surface-2/50 select-none"
                >
                  <div className="flex items-center gap-3 min-w-0 pr-4">
                    <span className="w-2.5 h-2.5 rounded-full bg-primary shrink-0" />
                    <h3 className="text-base font-bold text-ink truncate">
                      {group.label}
                    </h3>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-muted shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-primary' : ''
                    }`}
                  />
                </div>

                {/* Accordion Content Panel */}
                {isOpen && (
                  <div className="px-5 pb-5 pt-1 border-t border-line/50">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                      <div className="md:col-span-7 rounded-[14px] overflow-hidden bg-surface-2 aspect-[16/9] border border-line">
                        <img
                          src={photo.src}
                          alt={photo.alt || photo.title}
                          loading="lazy"
                          crossOrigin="anonymous"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="md:col-span-5 space-y-3">
                        <h4 className="text-lg font-bold text-ink leading-snug">
                          {photo.title}
                        </h4>
                        {photo.subtitle && (
                          <div className="flex items-center gap-1.5 text-xs text-muted">
                            <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                            <span>{photo.subtitle}</span>
                          </div>
                        )}
                        {photo.caption && (
                          <p className="text-sm text-ink/85 leading-relaxed">
                            {photo.caption}
                          </p>
                        )}
                        <div className="pt-2">
                          <Link
                            to="/gallery"
                            className="inline-flex items-center gap-1 min-h-[44px] py-2 text-xs font-semibold text-primary hover:underline"
                          >
                            <span>Open in Gallery Lightbox</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
