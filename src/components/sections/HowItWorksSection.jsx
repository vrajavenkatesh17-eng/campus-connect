import React from 'react';
import { UserCheck, QrCode, Award, ShieldCheck, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import BlurText from '../ui/BlurText/BlurText';
import AppButton from '../app/AppButton';
import { Reveal } from '../motion/Reveal';

const STEPS = [
  {
    step: '01',
    title: 'Register with Official Google SSO',
    description:
      'Sign in with your @francisxavier.ac.in institutional account. Your department, student roll number, and eligibility are authenticated automatically.',
    icon: UserCheck,
    badge: 'Step 1: Reservation',
    accent: 'border-l-primary',
  },
  {
    step: '02',
    title: 'Attend & Scan Live Cryptographic QR',
    description:
      'Arrive at the auditorium and scan the high-contrast 30-second rotating QR pass projected on the hall screen using your phone camera. Zero proxies possible.',
    icon: QrCode,
    badge: 'Step 2: Verification',
    accent: 'border-l-gold',
  },
  {
    step: '03',
    title: 'Earn Reward Points & Standings',
    description:
      'Every verified attendance earns accredited activity points credited to your institutional transcript, unlocking department leaderboard rankings.',
    icon: Award,
    badge: 'Step 3: Recognition',
    accent: 'border-l-primary',
  },
  {
    step: '04',
    title: 'Instant Verified Digital Certificate',
    description:
      'Download your official institutional certificate in vector-crisp A4 format, verifiable with a QR code and a 12-character verification code.',
    icon: ShieldCheck,
    badge: 'Step 4: Credential',
    accent: 'border-l-gold',
  },
];

/**
 * S-C2 (b) HOW IT WORKS: Scroll Stack with 4 pinned cards
 * DOM-only, CSS sticky stacking without scroll-jacking, fully compatible with Lenis.
 */
export default function HowItWorksSection({ className = '' }) {
  return (
    <section
      data-motion="how-it-works-section"
      className={`py-16 sm:py-24 border-t border-line bg-surface-2/20 ${className}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Column: Sticky Title & Description */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
            <Reveal>
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Institutional Workflow</span>
                </div>
                <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-ink tracking-tight">
                  <BlurText
                    text="How Campus Connect Works"
                    delay={40}
                    animateBy="words"
                    direction="top"
                  />
                </h2>
                <p className="text-sm text-muted leading-relaxed max-w-md">
                  From official Google authentication to verified digital certificate generation, every step is automated, seamless, and verified with a QR code.
                </p>
              </div>

              <div className="pt-4 flex items-center gap-3">
                <Link to="/events">
                  <AppButton variant="primary" size="sm" iconRight={ArrowRight}>
                    Explore Events
                  </AppButton>
                </Link>
                <Link to="/help">
                  <AppButton variant="secondary" size="sm">
                    Platform FAQs
                  </AppButton>
                </Link>
              </div>
            </Reveal>
          </div>

          {/* Right Column: Stacked Pinned Cards */}
          <div className="lg:col-span-7 space-y-6 relative">
            {STEPS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="sticky top-24 sm:top-28 transition-transform duration-200"
                  style={{ zIndex: idx + 1 }}
                >
                  <article className={`rounded-[20px] border border-line bg-surface p-6 sm:p-8 shadow-md border-l-4 ${item.accent} flex flex-col justify-between gap-6`}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-2 border border-line text-xs font-semibold text-ink">
                        <span>{item.badge}</span>
                      </div>
                      <span className="font-serif text-3xl sm:text-4xl font-bold text-muted/30 select-none">
                        {item.step}
                      </span>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                        <h3 className="text-lg sm:text-xl font-bold text-ink">
                          {item.title}
                        </h3>
                      </div>
                      <p className="text-sm text-muted leading-relaxed pl-13">
                        {item.description}
                      </p>
                    </div>
                  </article>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
