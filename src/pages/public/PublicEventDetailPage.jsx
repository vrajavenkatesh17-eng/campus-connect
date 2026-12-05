/**
 * Campus Connect — FXEC Autonomous Event Management System
 * Designed & built by Krish & Ihsan. All Rights Reserved.
 *
 * S-L.2 /events/:id: Public Event Detail Page
 * - Tilted Card poster, title, date/time, venue, speaker (name, designation, company, photo), description, departments
 * - Seats left (Counter), countdown (Counter) when upcoming
 * - "Sign in to register" -> /login?next=/events/:id
 * - When completed: shows public_summary and the event's approved photos
 * - Data from public_event(id) returning whitelisted columns for approved or completed events only;
 *   anything else renders NotFoundPage (404)
 * - Structured JSON-LD Event metadata for search engine indexing
 */

import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { eventService } from '../../services/eventService';
import PageContainer from '../../components/common/PageContainer';
import PageHeader from '../../components/common/PageHeader';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import TiltedCard from '../../components/common/TiltedCard';
import Counter from '../../components/ui/Counter/Counter';
import NotFoundPage from './NotFoundPage';
import { PageEnter } from '../../components/motion';
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Building2,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  ImageIcon,
} from 'lucide-react';

export default function PublicEventDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isNotFound, setIsNotFound] = useState(false);
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    let isMounted = true;

    async function loadPublicEvent() {
      setIsLoading(true);
      try {
        const data = await eventService.getPublicEvent(id);
        if (!isMounted) return;
        if (!data || !data.id) {
          setIsNotFound(true);
        } else {
          setEvent(data);
        }
      } catch (err) {
        console.warn('Error loading public event:', err);
        if (isMounted) setIsNotFound(true);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadPublicEvent();

    return () => {
      isMounted = false;
    };
  }, [id]);

  // Live countdown timer for upcoming event
  useEffect(() => {
    if (!event?.start_time) return;

    function updateCountdown() {
      const target = new Date(event.start_time).getTime();
      const now = new Date().getTime();
      const diff = Math.max(0, target - now);

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setCountdown({ days, hours, minutes, seconds });
    }

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [event?.start_time]);

  if (isLoading) {
    return (
      <div className="min-h-[calc(100dvh-64px)] flex flex-col items-center justify-center p-6 space-y-3 bg-bg">
        <Spinner size="lg" />
        <p className="text-xs text-muted font-medium">Loading session details...</p>
      </div>
    );
  }

  if (isNotFound || !event) {
    return <NotFoundPage />;
  }

  const seatsLeft = Math.max(0, (event.seat_capacity || 100) - (event.registered_count || 0));
  const isCompleted = event.status === 'completed' || new Date(event.end_time).getTime() <= Date.now();
  const eventDateStr = new Date(event.start_time || event.event_date).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const eventTimeStr = `${new Date(event.start_time).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })} – ${new Date(event.end_time).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'EducationEvent',
    name: event.title,
    description: event.description,
    startDate: event.start_time,
    endDate: event.end_time,
    eventStatus: isCompleted ? 'https://schema.org/EventScheduled' : 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: {
      '@type': 'Place',
      name: event.venue || 'Francis Xavier Engineering College',
      address: {
        '@type': 'PostalAddress',
        streetAddress: '103/G2, Bypass Road, Vannarpettai',
        addressLocality: 'Tirunelveli',
        postalCode: '627003',
        addressRegion: 'Tamil Nadu',
        addressCountry: 'IN',
      },
    },
    organizer: {
      '@type': 'Organization',
      name: 'Francis Xavier Engineering College',
      url: 'https://campus-connect-fxec.vercel.app',
    },
    performer: event.speaker?.name
      ? {
          '@type': 'Person',
          name: event.speaker.name,
          jobTitle: event.speaker.designation,
          worksFor: {
            '@type': 'Organization',
            name: event.speaker.company,
          },
        }
      : undefined,
  };

  return (
    <PageEnter className="py-8 sm:py-12 bg-bg min-h-[calc(100dvh-64px)]">
      {/* JSON-LD Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <PageContainer className="max-w-5xl space-y-10">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            to="/events"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-primary transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to All Events</span>
          </Link>
          <div className="flex items-center gap-2">
            {isCompleted ? (
              <Badge variant="neutral" size="sm">
                Concluded Session
              </Badge>
            ) : seatsLeft === 0 ? (
              <Badge variant="danger" size="sm">
                Registration Closed (Full)
              </Badge>
            ) : (
              <Badge variant="success" size="sm">
                Open for Registration
              </Badge>
            )}
          </div>
        </div>

        {/* Hero Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Tilted Card Poster */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-sm">
              <TiltedCard
                imageSrc={event.poster_url || '/brand/fxec-logo.png'}
                altText={event.title}
                captionText={event.title}
                containerHeight="380px"
                containerWidth="100%"
                imageHeight="380px"
                imageWidth="100%"
                rotateAmplitude={12}
                scaleOnHover={1.03}
                showMobileWarning={false}
                showTooltip={false}
                displayOverlayContent={true}
                overlayContent={
                  <div className="p-4 bg-gradient-to-t from-navy-deep/90 via-navy-deep/40 to-transparent w-full h-full flex flex-col justify-end text-white rounded-[15px]">
                    <span className="text-xs uppercase font-bold tracking-widest text-gold">
                      {event.venue}
                    </span>
                    <span className="font-serif font-bold text-sm line-clamp-2">
                      {event.title}
                    </span>
                  </div>
                }
              />
            </div>
          </div>

          {/* Right Column: Title, Metadata, Countdown, and Action */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-soft text-primary text-xs font-semibold">
                <Building2 className="w-3.5 h-3.5" />
                <span>Francis Xavier Engineering College</span>
              </div>
              <h1 className="font-serif font-bold text-2xl sm:text-3xl lg:text-4xl text-ink leading-tight">
                {event.title}
              </h1>
            </div>

            {/* Date, Time, Venue Pills */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
              <div className="p-3.5 rounded-[14px] bg-surface border border-line flex items-center gap-3">
                <Calendar className="w-5 h-5 text-primary shrink-0" />
                <div>
                  <span className="text-muted text-xs block">Date</span>
                  <span className="font-semibold text-ink">{eventDateStr}</span>
                </div>
              </div>
              <div className="p-3.5 rounded-[14px] bg-surface border border-line flex items-center gap-3">
                <Clock className="w-5 h-5 text-primary shrink-0" />
                <div>
                  <span className="text-muted text-xs block">Time</span>
                  <span className="font-semibold text-ink">{eventTimeStr}</span>
                </div>
              </div>
              <div className="p-3.5 rounded-[14px] bg-surface border border-line flex items-center gap-3 sm:col-span-2">
                <MapPin className="w-5 h-5 text-primary shrink-0" />
                <div>
                  <span className="text-muted text-xs block">Venue</span>
                  <span className="font-semibold text-ink">{event.venue}</span>
                </div>
              </div>
            </div>

            {/* Upcoming Countdown & Seat Gauges */}
            {!isCompleted ? (
              <div className="p-5 rounded-[20px] bg-gradient-to-br from-primary-soft via-surface to-surface-2 border border-line space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-line/60">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted">
                    Session Countdown
                  </span>
                  <div className="flex items-center gap-3 font-mono font-bold text-ink text-sm sm:text-base">
                    <span className="p-1.5 rounded-lg bg-surface border border-line">
                      <Counter value={countdown.days} />d
                    </span>
                    <span>:</span>
                    <span className="p-1.5 rounded-lg bg-surface border border-line">
                      <Counter value={countdown.hours} />h
                    </span>
                    <span>:</span>
                    <span className="p-1.5 rounded-lg bg-surface border border-line">
                      <Counter value={countdown.minutes} />m
                    </span>
                    <span>:</span>
                    <span className="p-1.5 rounded-lg bg-surface border border-line">
                      <Counter value={countdown.seconds} />s
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted font-medium">Available Seats Remaining:</span>
                  <div className="font-bold text-ink flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-primary" />
                    <span><Counter value={seatsLeft} /> / {event.seat_capacity || 100}</span>
                  </div>
                </div>

                <div className="pt-2">
                  {user ? (
                    <Link to={`/student/events`} className="w-full block">
                      <Button variant="primary" size="lg" className="w-full gap-2">
                        <span>Go to Student Portal to Register</span>
                        <ArrowRight className="w-4 h-4" />
                      </Button>
                    </Link>
                  ) : (
                    <Link to={`/login?next=/events/${event.id}`} className="w-full block">
                      <Button variant="primary" size="lg" className="w-full gap-2">
                        <span>Sign in to register</span>
                        <ArrowRight className="w-4 h-4" />
                      </Button>
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              /* Completed Event Notice */
              <div className="p-5 rounded-[20px] bg-surface-2 border border-line space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">
                  Session Completed
                </span>
                <p className="text-xs sm:text-sm text-ink leading-relaxed">
                  This guest lecture has concluded. Attendees can access their official certificates via the student credential portal or verify credentials using our registry.
                </p>
                <div className="pt-2">
                  <Link to="/verify">
                    <Button variant="secondary" size="sm" className="gap-2">
                      <ShieldCheck className="w-4 h-4 text-primary" />
                      <span>Verify an Issued Certificate</span>
                    </Button>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Speaker Profile Section */}
        {event.speaker?.name && (
          <Card className="border border-line bg-surface p-6 sm:p-8 rounded-[24px] shadow-xs space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-muted block">
              Distinguished Keynote Speaker
            </span>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
              <div className="w-16 h-16 rounded-full bg-surface-2 border-2 border-line overflow-hidden shrink-0 flex items-center justify-center">
                {event.speaker.photo_url ? (
                  <img
                    src={event.speaker.photo_url}
                    alt={event.speaker.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Users className="w-8 h-8 text-primary/50" />
                )}
              </div>
              <div className="space-y-1">
                <h3 className="font-serif font-bold text-xl text-ink">
                  {event.speaker.name}
                </h3>
                <p className="text-xs sm:text-sm text-muted">
                  {event.speaker.designation || 'Industry Specialist'}
                  {event.speaker.company ? ` • ${event.speaker.company}` : ''}
                </p>
              </div>
            </div>
          </Card>
        )}

        {/* Description & Target Departments */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-4">
            <h2 className="font-serif font-bold text-xl text-ink">
              About the Session
            </h2>
            <div className="p-6 rounded-[20px] bg-surface border border-line text-xs sm:text-sm text-muted leading-relaxed whitespace-pre-line shadow-xs">
              {event.description || 'No detailed session overview provided for this event.'}
            </div>

            {/* If completed, display public summary */}
            {isCompleted && event.public_summary && (
              <div className="space-y-3 pt-2">
                <h3 className="font-serif font-bold text-lg text-ink">
                  Executive Summary of Proceedings
                </h3>
                <div className="p-6 rounded-[20px] bg-surface-2 border border-line text-xs sm:text-sm text-ink leading-relaxed whitespace-pre-line shadow-xs">
                  {event.public_summary}
                </div>
              </div>
            )}
          </div>

          {/* Departments Sidebar */}
          <div className="space-y-4">
            <h2 className="font-serif font-bold text-xl text-ink">
              Target Audience
            </h2>
            <div className="p-6 rounded-[20px] bg-surface border border-line space-y-3 shadow-xs">
              <span className="text-xs text-muted block">
                Eligible Academic Departments:
              </span>
              <div className="flex flex-wrap gap-2">
                {(event.departments || ['All Departments']).map((dept) => (
                  <Badge key={dept} variant="primary" size="sm" className="font-semibold">
                    {dept}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Event Photos Gallery (For completed sessions) */}
        {isCompleted && event.photos && event.photos.length > 0 && (
          <section className="space-y-4 pt-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-primary" />
                <h2 className="font-serif font-bold text-xl text-ink">
                  Session Moments Gallery
                </h2>
              </div>
              <Link to="/gallery" className="text-xs font-semibold text-primary hover:underline">
                View Full Gallery &rarr;
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {event.photos.map((photo) => (
                <div
                  key={photo.id}
                  className="rounded-[16px] overflow-hidden border border-line bg-surface-2 aspect-square relative group"
                >
                  <img
                    src={photo.src}
                    alt={photo.caption || event.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                  {photo.caption && (
                    <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/80 to-transparent text-xs text-white truncate">
                      {photo.caption}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </PageContainer>
    </PageEnter>
  );
}
