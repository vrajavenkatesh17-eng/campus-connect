/* Draft - to be reviewed by the college */

/**
 * Campus Connect — FXEC Autonomous Event Management System
 * Designed & built by Krish & Ihsan. All Rights Reserved.
 *
 * S-L.4 /privacy: Institutional Privacy & Data Governance Policy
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
  ShieldCheck,
  Lock,
  Eye,
  Clock,
  Mail,
  Building2,
  FileText,
  UserCheck,
  CheckCircle2,
  Server,
  Cookie,
  UserCheck2,
  Scale,
} from 'lucide-react';

export default function PrivacyPolicyPage() {
  const { privacyVersion, supportEmail, collegeAddress } = useAppSettings();

  return (
    <PageEnter className="py-10 sm:py-16 bg-bg min-h-[calc(100dvh-64px)]">
      <PageContainer className="max-w-4xl space-y-10">
        {/* Page Header */}
        <PageHeader
          title="Privacy & Data Governance Policy"
          subtitle="Comprehensive institutional policy governing personal data collection, processing, access tiers, and student privacy on Campus Connect."
          badge="Institutional Policy"
          variant="public"
        />

        {/* Policy Metadata Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-[16px] bg-surface border border-line text-xs text-muted shadow-2xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-ink">Effective Date:</span>
            <span>Academic Year 2026–2027</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-ink">Policy Version:</span>
            <Badge variant="primary" size="sm" className="font-mono">
              v{privacyVersion || '1.0.0'}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-ink">Governing Law:</span>
            <span>Digital Personal Data Protection Act, 2023 (India) *</span>
          </div>
        </div>

        {/* Executive Summary Card */}
        <Card className="border border-line bg-surface p-6 sm:p-8 rounded-[20px] shadow-xs space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-xl text-ink">
                Institutional Privacy Commitment
              </h2>
              <span className="text-xs text-muted">Francis Xavier Engineering College (Autonomous)</span>
            </div>
          </div>
          <p className="text-sm text-muted leading-relaxed">
            Campus Connect is the autonomous event management platform of Francis Xavier Engineering College (FXEC). This policy explains plainly what personal data we collect from students, faculty, and guest speakers, why it is collected, who has access to it, and how it is secured. Student personal information is never sold, leased, or shared with commercial advertising brokers.
          </p>
        </Card>

        {/* Policy Body */}
        <div className="space-y-8">
          {/* 1. What Data We Collect */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-primary-soft text-primary flex items-center justify-center font-bold text-xs shrink-0">
                1
              </div>
              <h2 className="font-serif font-bold text-xl sm:text-2xl text-ink">
                What Data We Collect
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-[16px] bg-surface border border-line space-y-2">
                <div className="flex items-center gap-2 text-ink font-semibold text-sm">
                  <UserCheck className="w-4 h-4 text-primary" />
                  <span>Google Sign-In Identity</span>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  Your full name, official college email address (<span className="font-mono text-ink">@francisxavier.ac.in</span>), and Google account avatar image.
                </p>
              </div>

              <div className="p-5 rounded-[16px] bg-surface border border-line space-y-2">
                <div className="flex items-center gap-2 text-ink font-semibold text-sm">
                  <Building2 className="w-4 h-4 text-primary" />
                  <span>Academic Demographics</span>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  Academic department (e.g., CSE, IT, AI&DS, ECE, Mechanical), year of study (1–4), college roll/register number, and optional phone number.
                </p>
              </div>

              <div className="p-5 rounded-[16px] bg-surface border border-line space-y-2">
                <div className="flex items-center gap-2 text-ink font-semibold text-sm">
                  <Clock className="w-4 h-4 text-primary" />
                  <span>Registrations & Live Attendance</span>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  Event bookings, seat reservations, check-in timestamps recorded via live rotating QR code scans, and physical venue presence.
                </p>
              </div>

              <div className="p-5 rounded-[16px] bg-surface border border-line space-y-2">
                <div className="flex items-center gap-2 text-ink font-semibold text-sm">
                  <FileText className="w-4 h-4 text-primary" />
                  <span>Points, Feedback & Certificates</span>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  Skill reward points ledger, event feedback ratings, and officially registered digital certificates of participation.
                </p>
              </div>
            </div>
          </section>

          {/* 2. Why We Collect Data */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-primary-soft text-primary flex items-center justify-center font-bold text-xs shrink-0">
                2
              </div>
              <h2 className="font-serif font-bold text-xl sm:text-2xl text-ink">
                Why We Collect It (Purpose of Processing)
              </h2>
            </div>

            <div className="p-6 rounded-[16px] bg-surface border border-line space-y-3 text-xs sm:text-sm text-muted leading-relaxed">
              <p>
                We process your data strictly to deliver college events and academic services:
              </p>
              <ul className="space-y-2 pl-2">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span>Facilitating seat reservations and avoiding venue overcrowding.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span>Live attendance verification via time-limited rotating QR codes.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span>Issuing verifiable digital certificates of participation with unique QR verification codes.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span>Auditing co-curricular activity points for institutional and autonomous graduation requirements.</span>
                </li>
              </ul>
            </div>
          </section>

          {/* 3. Who Can See What */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-primary-soft text-primary flex items-center justify-center font-bold text-xs shrink-0">
                3
              </div>
              <h2 className="font-serif font-bold text-xl sm:text-2xl text-ink">
                Who Can See What (Access Tiers)
              </h2>
            </div>

            <div className="p-6 rounded-[16px] bg-surface border border-line space-y-4">
              <ul className="space-y-3 text-xs sm:text-sm text-muted">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-ink">Students:</strong> Have complete visibility into their own profile, registered events, attendance history, earned points, and certificates. Students cannot see other students' personal records.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-ink">Faculty Coordinators:</strong> Can view attendee lists and attendance counts only for sessions they coordinate. They cannot see student activity in other coordinators' sessions.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-ink">College Administrators:</strong> Have oversight over campus-wide metrics, system audit logs, and institutional accreditation reports.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-ink">Public Visitors:</strong> Can browse only approved upcoming events, completed event highlights, and approved gallery photos. No student names, emails, or attendance data are ever surfaced publicly.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-ink">Certificate Verification Registry:</strong> External parties scanning a certificate QR code or visiting <span className="font-mono text-ink">/verify/:code</span> see only the verified recipient name, event title, date, and college issuer. Register numbers, emails, and grades remain completely concealed.
                  </span>
                </li>
              </ul>
            </div>
          </section>

          {/* 4. Anonymous Feedback Guarantee */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-primary-soft text-primary flex items-center justify-center font-bold text-xs shrink-0">
                4
              </div>
              <h2 className="font-serif font-bold text-xl sm:text-2xl text-ink">
                Anonymous Feedback Protection
              </h2>
            </div>

            <div className="p-6 rounded-[16px] bg-surface border border-line space-y-3 text-xs sm:text-sm text-muted leading-relaxed">
              <p>
                Student feedback ratings and open comments are collected on an anonymous basis. The database schema strictly decouples feedback submissions from student identity. Neither event coordinators nor administrators can trace feedback comments or ratings back to an individual student.
              </p>
            </div>
          </section>

          {/* 5. Processors & Infrastructure */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-primary-soft text-primary flex items-center justify-center font-bold text-xs shrink-0">
                5
              </div>
              <h2 className="font-serif font-bold text-xl sm:text-2xl text-ink">
                Third-Party Service Processors
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-[16px] bg-surface border border-line space-y-1.5">
                <span className="font-semibold text-ink text-sm block">Supabase Inc.</span>
                <p className="text-xs text-muted">
                  Secure institutional database hosting and encrypted cloud asset storage.
                </p>
              </div>
              <div className="p-4 rounded-[16px] bg-surface border border-line space-y-1.5">
                <span className="font-semibold text-ink text-sm block">Vercel Inc.</span>
                <p className="text-xs text-muted">
                  Static edge hosting, content delivery network (CDN), and HTTPS security certificates.
                </p>
              </div>
              <div className="p-4 rounded-[16px] bg-surface border border-line space-y-1.5">
                <span className="font-semibold text-ink text-sm block">Google Identity</span>
                <p className="text-xs text-muted">
                  OAuth 2.0 institutional single sign-on authentication service.
                </p>
              </div>
            </div>
          </section>

          {/* 6. Cookies & Local Storage */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-primary-soft text-primary flex items-center justify-center font-bold text-xs shrink-0">
                6
              </div>
              <h2 className="font-serif font-bold text-xl sm:text-2xl text-ink">
                Cookies & Local Storage
              </h2>
            </div>

            <div className="p-6 rounded-[16px] bg-surface border border-line space-y-3 text-xs sm:text-sm text-muted leading-relaxed">
              <p>
                Campus Connect utilizes strictly functional browser local storage and session cookies:
              </p>
              <ul className="space-y-2 pl-2">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span><strong className="text-ink">Authentication Token:</strong> Preserves your secure login session.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span><strong className="text-ink">Theme Preference:</strong> Stores your chosen Navy & Gold light/dark mode.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span><strong className="text-ink">Preloader State:</strong> Prevents preloader playback on repeat navigations in the same session.</span>
                </li>
              </ul>
              <p className="text-xs text-muted pt-1">
                We do NOT place any third-party advertising cookies or cross-site tracking pixels.
              </p>
            </div>
          </section>

          {/* 7. Data Retention */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-primary-soft text-primary flex items-center justify-center font-bold text-xs shrink-0">
                7
              </div>
              <h2 className="font-serif font-bold text-xl sm:text-2xl text-ink">
                Data Retention
              </h2>
            </div>

            <div className="p-6 rounded-[16px] bg-surface border border-line space-y-3 text-xs sm:text-sm text-muted leading-relaxed">
              <p>
                Personal account data and attendance ledgers are retained for the duration of the student's active enrollment at FXEC plus a proposed archive period of <strong>5 years following graduation</strong> (to be confirmed by the college) to facilitate accreditation verification, transcript audits, and alumni credential checks.
              </p>
            </div>
          </section>

          {/* 8. User Rights & Statutory Compliance */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-primary-soft text-primary flex items-center justify-center font-bold text-xs shrink-0">
                8
              </div>
              <h2 className="font-serif font-bold text-xl sm:text-2xl text-ink">
                Your Rights & Legal Compliance
              </h2>
            </div>

            <div className="p-6 rounded-[16px] bg-surface border border-line space-y-3 text-xs sm:text-sm text-muted leading-relaxed">
              <p>
                In accordance with the <strong>Digital Personal Data Protection Act, 2023 (DPDP Act, India)</strong> (subject to final institutional legal review by the college), enrolled students and faculty have the right to:
              </p>
              <ul className="space-y-2 pl-2">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span>Access their registered personal information and attendance history.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span>Request correction of inaccurate departmental or profile records.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span>Lodge queries with the college data protection grievance officer.</span>
                </li>
              </ul>
              <div className="pt-3 border-t border-line text-xs text-muted">
                <p>
                  To exercise your data protection rights, submit a written inquiry to{' '}
                  <a href={`mailto:${supportEmail}`} className="text-primary font-semibold hover:underline">
                    {supportEmail}
                  </a>{' '}
                  or visit the College Administration Office at {collegeAddress}.
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Footer Navigation */}
        <div className="pt-6 border-t border-line flex flex-wrap items-center justify-between gap-4 text-xs">
          <Link to="/terms" className="inline-flex items-center min-h-[44px] py-2 text-primary hover:underline font-semibold">
            Review Terms of Service &rarr;
          </Link>
          <Link to="/contact" className="inline-flex items-center min-h-[44px] py-2 text-muted hover:text-ink transition-colors">
            Contact College Administration
          </Link>
        </div>
      </PageContainer>
    </PageEnter>
  );
}
