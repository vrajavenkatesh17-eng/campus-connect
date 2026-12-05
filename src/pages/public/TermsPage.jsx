/* Draft - to be reviewed by the college */

/**
 * Campus Connect — FXEC Autonomous Event Management System
 * Designed & built by Krish & Ihsan. All Rights Reserved.
 *
 * S-L.4 /terms: Institutional Terms of Service
 * Formatted with Navy & Gold semantic tokens, PageHeader, PageEnter, and accessible typography.
 * Strictly adheres to S-L.4 legal disclosure requirements.
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { useAppSettings } from '../../hooks/useAppSettings';
import PageContainer from '../../components/common/PageContainer';
import PageHeader from '../../components/common/PageHeader';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import { PageEnter } from '../../components/motion';
import {
  FileText,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Scale,
  Award,
  Users,
} from 'lucide-react';

export default function TermsPage() {
  const { termsVersion, supportEmail, collegeAddress } = useAppSettings();

  return (
    <PageEnter className="py-10 sm:py-16 bg-bg min-h-[calc(100dvh-64px)]">
      <PageContainer className="max-w-4xl space-y-10">
        {/* Header */}
        <PageHeader
          title="Terms of Service & Usage"
          subtitle="Terms governing event participation, seat reservations, live attendance verification, digital credentials, and academic conduct across Campus Connect."
          badge="Institutional Policy"
          variant="public"
        />

        {/* Terms Metadata Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-[16px] bg-surface border border-line text-xs text-muted shadow-2xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-ink">Effective Date:</span>
            <span>Academic Year 2026–2027</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-ink">Terms Version:</span>
            <Badge variant="primary" size="sm" className="font-mono">
              v{termsVersion || '1.0.0'}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-ink">Jurisdiction:</span>
            <span>Tirunelveli, Tamil Nadu, India *</span>
          </div>
        </div>

        {/* Content Sections */}
        <div className="space-y-8">
          {/* 1. Platform Purpose & Eligibility */}
          <section className="space-y-3">
            <h2 className="font-serif font-bold text-xl sm:text-2xl text-ink">
              1. Platform Purpose & Eligibility
            </h2>
            <div className="p-6 rounded-[16px] bg-surface border border-line text-xs sm:text-sm text-muted leading-relaxed space-y-3">
              <p>
                Campus Connect is the official autonomous event management and experiential learning platform of Francis Xavier Engineering College (FXEC). Access to student and faculty portals requires authentication with an official college-issued Google account (<span className="font-mono text-ink">@francisxavier.ac.in</span>).
              </p>
              <p>
                User accounts and credentials are strictly personal and non-transferable. Impersonation of another student or faculty member is a violation of institutional policy.
              </p>
            </div>
          </section>

          {/* 2. Seat Reservations & Punctuality */}
          <section className="space-y-3">
            <h2 className="font-serif font-bold text-xl sm:text-2xl text-ink">
              2. Seat Reservations & Attendance Code of Conduct
            </h2>
            <div className="p-6 rounded-[16px] bg-surface border border-line text-xs sm:text-sm text-muted leading-relaxed space-y-3">
              <ul className="space-y-2.5">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-ink">Seat Reservations:</strong> Registering for an approved session constitutes an academic commitment to attend. If unable to attend, students must cancel their reservation before the registration deadline so peers on the waitlist can participate.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-ink">Attendance Verification:</strong> Attendance is authenticated exclusively through live rotating dynamic QR code scanning at the physical venue. Sharing, recording, photographing, or broadcasting attendance QR codes is strictly prohibited.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-ink">Punctuality & Capacity:</strong> Venue safety regulations require registered attendees to take their seats before the session starts. Unclaimed seats may be released to spot registrants after the grace period.
                  </span>
                </li>
              </ul>
            </div>
          </section>

          {/* 3. Digital Certificates & Reward Points */}
          <section className="space-y-3">
            <h2 className="font-serif font-bold text-xl sm:text-2xl text-ink">
              3. Digital Certificates & Reward Points
            </h2>
            <div className="p-6 rounded-[16px] bg-surface border border-line text-xs sm:text-sm text-muted leading-relaxed space-y-3">
              <p>
                Participation certificates and reward points are issued autonomously upon verified attendance check-in and submission of required session feedback (where mandated by platform settings).
              </p>
              <p>
                Each certificate carries an official 12-character Crockford Base32 credential identifier (<span className="font-mono text-ink">XXXX-XXXX-XXXX</span>) registered in the college credential database. Certificates are officially verified and can be validated by external employers via the public verification registry at <span className="font-mono text-ink">/verify</span>.
              </p>
            </div>
          </section>

          {/* 4. Intellectual Property & Academic Materials */}
          <section className="space-y-3">
            <h2 className="font-serif font-bold text-xl sm:text-2xl text-ink">
              4. Intellectual Property & Educational Materials
            </h2>
            <div className="p-6 rounded-[16px] bg-surface border border-line text-xs sm:text-sm text-muted leading-relaxed space-y-3">
              <p>
                Session presentation decks, learning materials, and lecture notes shared by industry speakers and faculty remain the intellectual property of their respective creators. These materials are licensed strictly for educational reference by enrolled attendees.
              </p>
              <p>
                The Campus Connect application and user interface are designed & built by Krish & Ihsan for Francis Xavier Engineering College. All institutional marks, crests, and emblems are the exclusive property of FXEC.
              </p>
            </div>
          </section>

          {/* 5. Contact & Institutional Administration */}
          <section className="space-y-3">
            <h2 className="font-serif font-bold text-xl sm:text-2xl text-ink">
              5. Enquiries & Contact
            </h2>
            <div className="p-6 rounded-[16px] bg-surface border border-line text-xs sm:text-sm text-muted leading-relaxed space-y-2">
              <p>
                For questions regarding these terms, contact the Event Management Cell at{' '}
                <a href={`mailto:${supportEmail}`} className="text-primary font-semibold hover:underline">
                  {supportEmail}
                </a>.
              </p>
              <p className="text-xs text-muted">
                Francis Xavier Engineering College, {collegeAddress}.
              </p>
            </div>
          </section>
        </div>

        {/* Footer Navigation */}
        <div className="pt-6 border-t border-line flex flex-wrap items-center justify-between gap-4 text-xs">
          <Link to="/privacy" className="inline-flex items-center min-h-[44px] py-2 text-primary hover:underline font-semibold">
            Review Privacy Policy &rarr;
          </Link>
          <Link to="/contact" className="inline-flex items-center min-h-[44px] py-2 text-muted hover:text-ink transition-colors">
            Contact College Administration
          </Link>
        </div>
      </PageContainer>
    </PageEnter>
  );
}
