import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Mic, Building2, Linkedin, ExternalLink } from 'lucide-react';
import BlurText from '../ui/BlurText/BlurText';
import { Reveal } from '../motion/Reveal';
import { eventService } from '../../services/eventService';

/**
 * S-C2 (a) SPEAKERS: Chroma Grid of past guest speakers
 * (photo, name, designation, company) from public_speakers(limit 12).
 * Only speakers of completed events whose record has speaker_consent = true.
 * Hides completely if none exist.
 */
export default function SpeakersSection({ className = '' }) {
  const { data: speakers = [], isLoading } = useQuery({
    queryKey: ['public-speakers-showcase'],
    queryFn: () => eventService.getPublicSpeakers(12),
    staleTime: 5 * 60 * 1000,
  });

  // Strict constraint: Hide if none
  if (!isLoading && (!speakers || speakers.length === 0)) {
    return null;
  }

  return (
    <section
      data-motion="speakers-section"
      className={`py-16 sm:py-20 border-t border-line ${className}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <Reveal>
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
              <Mic className="w-3.5 h-3.5" />
              <span>Distinguished Voices</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
              <BlurText
                text="Past Guest Speakers"
                delay={45}
                animateBy="words"
                direction="top"
              />
            </h2>
            <p className="text-sm text-muted max-w-xl">
              Industry pioneers, research luminaries, and technical leaders who have mentored FXEC students.
            </p>
          </div>
        </Reveal>

        {/* Chroma Grid layout */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {speakers.map((spk, idx) => (
            <article
              key={spk.id || idx}
              className="group relative rounded-[18px] border border-line bg-surface p-5 flex flex-col justify-between overflow-hidden shadow-xs hover:border-primary/40 hover:shadow-md transition-all duration-300"
            >
              {/* Subtle Chroma Accent Pill / Gradient Bar */}
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-primary via-gold to-primary opacity-70 group-hover:opacity-100 transition-opacity" />

              <div className="space-y-4">
                <div className="relative w-20 h-20 rounded-full overflow-hidden border-2 border-line group-hover:border-primary/50 transition-colors bg-surface-2">
                  {spk.photo_url ? (
                    <img
                      src={spk.photo_url}
                      alt={spk.name}
                      width={80}
                      height={80}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-primary-soft text-primary font-bold text-xl">
                      {spk.name?.charAt(0) || 'S'}
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <h3 className="text-base font-bold text-ink group-hover:text-primary transition-colors">
                    {spk.name}
                  </h3>
                  <p className="text-xs font-medium text-muted line-clamp-1">
                    {spk.designation || 'Guest Speaker'}
                  </p>
                  <div className="flex items-center gap-1.5 text-xs text-ink/80 pt-1">
                    <Building2 className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="truncate">{spk.company}</span>
                  </div>
                </div>
              </div>

              {spk.linkedin_url && (
                <div className="pt-4 border-t border-line/60 mt-4 flex items-center justify-between">
                  <span className="text-xs text-muted truncate">Verified Profile</span>
                  <a
                    href={spk.linkedin_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted hover:text-primary transition-colors p-1"
                    aria-label={`${spk.name} on LinkedIn`}
                  >
                    <Linkedin className="w-4 h-4" />
                  </a>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
