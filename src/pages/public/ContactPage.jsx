/* Draft - to be reviewed by the college */

/**
 * Campus Connect — FXEC Autonomous Event Management System
 * Architected by Krish & Ihsan. All Rights Reserved.
 *
 * S-L.4 /contact: Institutional Contact Directory & Office Details
 * Shows app_settings address, phone, email, and mailto launcher button (no form).
 * Formatted with Navy & Gold tokens, semantic cards, and accessible typography.
 */

import React from 'react';
import { Link } from 'react-router-dom';
import { useAppSettings } from '../../hooks/useAppSettings';
import PageContainer from '../../components/common/PageContainer';
import PageHeader from '../../components/common/PageHeader';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import { PageEnter } from '../../components/motion';
import {
  MapPin,
  Mail,
  Phone,
  Building2,
  ExternalLink,
  Send,
  GraduationCap,
} from 'lucide-react';

const DEPARTMENTS = [
  { name: 'Computer Science & Engineering', code: 'CSE', email: 'events.cse@francisxavier.ac.in' },
  { name: 'Artificial Intelligence & Data Science', code: 'AI&DS', email: 'events.aids@francisxavier.ac.in' },
  { name: 'Electronics & Communication Engineering', code: 'ECE', email: 'events.ece@francisxavier.ac.in' },
  { name: 'Electrical & Electronics Engineering', code: 'EEE', email: 'events.eee@francisxavier.ac.in' },
  { name: 'Mechanical Engineering', code: 'MECH', email: 'events.mech@francisxavier.ac.in' },
  { name: 'Civil Engineering', code: 'CIVIL', email: 'events.civil@francisxavier.ac.in' },
  { name: 'Information Technology', code: 'IT', email: 'events.it@francisxavier.ac.in' },
  { name: 'Master of Business Administration', code: 'MBA', email: 'events.mba@francisxavier.ac.in' },
  { name: 'Master of Computer Applications', code: 'MCA', email: 'events.mca@francisxavier.ac.in' },
];

export default function ContactPage() {
  const { collegeAddress, collegePhone, supportEmail } = useAppSettings();

  return (
    <PageEnter className="py-10 sm:py-16 bg-bg min-h-[calc(100dvh-64px)]">
      <PageContainer className="max-w-4xl space-y-10">
        {/* Header */}
        <PageHeader
          title="Institutional Contact & Office"
          subtitle="Get in touch with the Francis Xavier Engineering College Event Management Cell, department coordinators, or administrative support."
          badge="Campus Directory"
          variant="public"
        />

        {/* Primary Contact Cards from app_settings */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Institutional Email */}
          <Card className="border border-line bg-surface p-6 rounded-[20px] shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-full bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-base text-ink">
              Institutional Email
            </h3>
            <p className="text-xs text-muted leading-relaxed">
              Official inquiries regarding sessions, credentials, and institutional administration:
            </p>
            <a
              href={`mailto:${supportEmail}`}
              className="text-xs font-semibold text-primary hover:underline break-all inline-flex items-center min-h-[44px] py-1"
            >
              {supportEmail}
            </a>
          </Card>

          {/* Institutional Telephone */}
          <Card className="border border-line bg-surface p-6 rounded-[20px] shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-full bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <Phone className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-base text-ink">
              Campus Telephone
            </h3>
            <p className="text-xs text-muted leading-relaxed">
              Direct institutional line during working hours (Mon – Fri: 8:45 AM – 5:00 PM IST):
            </p>
            <a
              href={`tel:${collegePhone}`}
              className="text-xs font-semibold text-primary hover:underline inline-flex items-center min-h-[44px] py-1 font-mono"
            >
              {collegePhone}
            </a>
          </Card>

          {/* Campus Location */}
          <Card className="border border-line bg-surface p-6 rounded-[20px] shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-full bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <h3 className="font-serif font-bold text-base text-ink">
              Campus Address
            </h3>
            <p className="text-xs text-muted leading-relaxed">
              {collegeAddress}
            </p>
            <a
              href="https://maps.google.com/?q=Francis+Xavier+Engineering+College+Tirunelveli"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 min-h-[44px] py-1"
            >
              <span>View on Google Maps</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </Card>
        </div>

        {/* Department Coordinators Directory */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif font-bold text-xl sm:text-2xl text-ink">
              Department Event Coordinators
            </h2>
            <Badge variant="neutral" size="sm">
              {DEPARTMENTS.length} Academic Departments
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {DEPARTMENTS.map((dept) => (
              <div
                key={dept.code}
                className="p-4 rounded-[16px] bg-surface border border-line space-y-2 hover:border-primary/30 transition-colors shadow-2xs"
              >
                <div className="flex items-center justify-between">
                  <Badge variant="primary" size="sm" className="font-mono font-bold text-xs">
                    {dept.code}
                  </Badge>
                </div>
                <h4 className="font-serif font-bold text-sm text-ink leading-tight">
                  {dept.name}
                </h4>
                <a
                  href={`mailto:${dept.email}`}
                  className="text-xs text-muted hover:text-primary transition-colors flex items-center gap-1.5 min-h-[44px] py-1"
                >
                  <Mail className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span className="truncate">{dept.email}</span>
                </a>
              </div>
            ))}
          </div>
        </section>

        {/* Quick Email Launcher CTA (No Form per S-L.4) */}
        <div className="p-8 rounded-[24px] bg-gradient-to-br from-primary-soft via-surface to-surface-2 border border-line text-center space-y-4 shadow-xs">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-surface border border-line text-xs font-semibold text-ink shadow-2xs">
            <GraduationCap className="w-4 h-4 text-primary" />
            <span>Francis Xavier Engineering College (Autonomous)</span>
          </div>
          <h3 className="font-serif font-bold text-2xl text-ink">
            Need Support or Technical Assistance?
          </h3>
          <p className="text-xs sm:text-sm text-muted max-w-lg mx-auto leading-relaxed">
            Whether you are an industry expert proposing a lecture, a student with attendance verification questions, or a faculty coordinator needing event support, our team is here to assist.
          </p>
          <div className="pt-2">
            <a href={`mailto:${supportEmail}?subject=Campus%20Connect%20Support%20Request`}>
              <Button variant="primary" size="md" className="gap-2">
                <Send className="w-4 h-4" />
                <span>Launch Email Client</span>
              </Button>
            </a>
          </div>
        </div>

        {/* Footer Navigation */}
        <div className="pt-6 border-t border-line flex flex-wrap items-center justify-between gap-4 text-xs">
          <Link to="/privacy" className="inline-flex items-center min-h-[44px] py-2 text-primary hover:underline font-semibold">
            Privacy Policy
          </Link>
          <Link to="/terms" className="inline-flex items-center min-h-[44px] py-2 text-primary hover:underline font-semibold">
            Terms of Service
          </Link>
          <Link to="/verify" className="inline-flex items-center min-h-[44px] py-2 text-muted hover:text-ink transition-colors">
            Verify Digital Certificate Registry
          </Link>
        </div>
      </PageContainer>
    </PageEnter>
  );
}
