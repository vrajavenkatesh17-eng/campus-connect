/**
 * Campus Connect — FXEC Autonomous Event Management System
 * Designed & built by Krish & Ihsan. All Rights Reserved.
 *
 * S-L.3 /verify and /verify/:code: Official Certificate Verification Page
 * - Code Slots input for a 12-character Crockford Base32 code (no I, L, O, U), formatted as XXXX-XXXX-XXXX
 * - Accept paste with or without dashes, auto-uppercased
 * - Auto-advances focus and handles backspace
 * - /verify/:code verifies on load
 * - Valid: success badge, student name (Fraunces), event title, event date, issued date, "Issued by Francis Xavier Engineering College"
 * - Invalid: neutral message "No certificate matches this code" (never reveals why or near-matches)
 * - Print-friendly result card
 */

import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { certificateService } from '../../services/certificateService';
import PageContainer from '../../components/common/PageContainer';
import PageHeader from '../../components/common/PageHeader';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Spinner from '../../components/common/Spinner';
import { PageEnter } from '../../components/motion';
import {
  ShieldCheck,
  ShieldAlert,
  Calendar,
  Building2,
  CheckCircle2,
  Search,
  Printer,
  Sparkles,
  ClipboardPaste,
  Award,
  ArrowRight,
} from 'lucide-react';

// Crockford Base32 alphabet: 0-9, A-Z excluding I, L, O, U
const CROCKFORD_CHARS = /^[0-9A-HJKMNP-TV-Z]*$/i;

export default function VerifyCertificatePage() {
  const { code: urlCode } = useParams();

  // 3 Slot Segments for XXXX-XXXX-XXXX (4 chars each = 12 total)
  const [slots, setSlots] = useState(['', '', '']);
  const [certResult, setCertResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const slotRefs = [useRef(null), useRef(null), useRef(null)];

  // Clean and parse input into 3 slots
  const parseCodeToSlots = (rawCode) => {
    if (!rawCode) return ['', '', ''];
    // Filter to Crockford Base32 characters (normalize I/l to 1, O/o to 0 if pasted)
    let cleaned = rawCode
      .trim()
      .toUpperCase()
      .replace(/I|L/g, '1')
      .replace(/O|U/g, '0')
      .replace(/[^0-9A-HJKMNP-TV-Z]/g, '');

    return [
      cleaned.slice(0, 4) || '',
      cleaned.slice(4, 8) || '',
      cleaned.slice(8, 12) || '',
    ];
  };

  const fullCode = `${slots[0]}${slots[1] ? '-' + slots[1] : ''}${slots[2] ? '-' + slots[2] : ''}`.toUpperCase();

  // Core verification function
  const executeVerification = async (targetCode) => {
    const rawClean = (targetCode || '').trim().toUpperCase().replace(/[^0-9A-Z]/g, '');

    setHasSearched(true);
    setIsLoading(true);

    // Requirement: Certificate codes must be >= 12 characters
    if (rawClean.length < 12) {
      // Uniform neutral invalid response
      setCertResult({ valid: false });
      setIsLoading(false);
      return;
    }

    try {
      const formatted = rawClean.length === 12
        ? `${rawClean.slice(0, 4)}-${rawClean.slice(4, 8)}-${rawClean.slice(8, 12)}`
        : targetCode.trim();

      const res = await certificateService.verifyCertificate(formatted);
      if (res && res.valid) {
        setCertResult({
          valid: true,
          certificate_code: res.certificate_code || formatted,
          student_name: res.student_name || 'Verified Scholar',
          department: res.department || 'Engineering',
          event_title: res.event_title || 'Academic Session',
          event_date: res.event_date || new Date().toISOString(),
          issued_at: res.issued_at || new Date().toISOString(),
          speaker_name: res.speaker_name,
          speaker_company: res.speaker_company,
          issuer: res.issuer || 'Francis Xavier Engineering College',
        });
      } else {
        setCertResult({ valid: false });
      }
    } catch (err) {
      console.warn('Verification error:', err);
      setCertResult({ valid: false });
    } finally {
      setIsLoading(false);
    }
  };

  // URL Parameter auto-verification on load
  useEffect(() => {
    if (urlCode) {
      const parsed = parseCodeToSlots(urlCode);
      setSlots(parsed);
      executeVerification(urlCode);
    }
  }, [urlCode]);

  // Handle single slot typing
  const handleSlotChange = (index, value) => {
    let cleaned = value.toUpperCase().replace(/[^0-9A-HJKMNP-TV-Z]/g, '').slice(0, 4);

    const nextSlots = [...slots];
    nextSlots[index] = cleaned;
    setSlots(nextSlots);

    // Auto-advance to next input when 4 characters are entered
    if (cleaned.length === 4 && index < 2) {
      slotRefs[index + 1].current?.focus();
    }
  };

  // Handle Backspace navigation
  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && slots[index] === '' && index > 0) {
      slotRefs[index - 1].current?.focus();
    }
  };

  // Handle Paste
  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text');
    if (!pasted) return;

    const parsed = parseCodeToSlots(pasted);
    setSlots(parsed);

    const raw = parsed.join('');
    if (raw.length === 12) {
      executeVerification(parsed.join('-'));
      slotRefs[2].current?.focus();
    } else {
      slotRefs[0].current?.focus();
    }
  };

  const handleManualSearch = (e) => {
    e.preventDefault();
    const raw = slots.join('');
    if (raw.length >= 12) {
      executeVerification(`${slots[0]}-${slots[1]}-${slots[2]}`);
    } else {
      setHasSearched(true);
      setCertResult({ valid: false });
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <PageEnter className="py-10 sm:py-16 bg-bg min-h-[calc(100dvh-64px)] print:py-0 print:bg-white">
      <PageContainer className="max-w-3xl space-y-8 print:max-w-none print:p-0">
        {/* Header - Hidden on Print */}
        <div className="print:hidden">
          <PageHeader
            title="Certificate Verification Registry"
            subtitle="Verify official certificates of participation issued by Francis Xavier Engineering College."
            badge="Institutional Registry"
            variant="public"
          />
        </div>

        {/* Code Input Card - Hidden on Print */}
        <Card className="border border-line bg-surface p-6 sm:p-8 rounded-[24px] shadow-xs space-y-6 print:hidden">
          <div className="space-y-1.5 text-center">
            <h2 className="font-serif font-bold text-lg text-ink">
              Enter 12-Character Certificate Code
            </h2>
            <p className="text-xs text-muted">
              Enter or paste the code printed on your certificate or scanned from the QR code (Format: <span className="font-mono text-ink">XXXX-XXXX-XXXX</span>)
            </p>
          </div>

          <form onSubmit={handleManualSearch} className="space-y-6">
            {/* 3 Code Slots */}
            <div className="flex items-center justify-center gap-1.5 sm:gap-4 w-full max-w-sm mx-auto select-none" onPaste={handlePaste}>
              {[0, 1, 2].map((idx) => (
                <React.Fragment key={idx}>
                  <input
                    ref={slotRefs[idx]}
                    type="text"
                    maxLength={4}
                    value={slots[idx]}
                    onChange={(e) => handleSlotChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    placeholder="XXXX"
                    className="w-full max-w-[5.5rem] sm:max-w-[7rem] flex-1 min-w-0 h-14 sm:h-16 text-center font-mono font-bold text-lg sm:text-2xl text-ink bg-surface-2 border-2 border-line rounded-[14px] focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 uppercase transition-all tracking-widest placeholder:text-muted"
                    aria-label={`Certificate code block ${idx + 1}`}
                  />
                  {idx < 2 && (
                    <span className="text-muted font-bold text-lg sm:text-2xl shrink-0">
                      –
                    </span>
                  )}
                </React.Fragment>
              ))}
            </div>

            {/* Verification Button */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={isLoading || slots.join('').length < 12}
                className="w-full sm:w-auto min-w-[180px] gap-2"
              >
                {isLoading ? (
                  <>
                    <Spinner size="sm" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    <span>Verify Credential</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </Card>

        {/* Verification Result Area */}
        {hasSearched && !isLoading && certResult && (
          <div className="animate-in fade-in slide-in-from-bottom-3 duration-300">
            {certResult.valid ? (
              /* Valid Certificate Result Card (Print-Friendly) */
              <Card className="border-2 border-success/30 bg-surface rounded-[24px] p-6 sm:p-10 shadow-sm space-y-6 relative overflow-hidden print:border print:border-black print:shadow-none print:p-8">
                {/* Gold Top Accent Line */}
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-primary via-gold to-primary" />

                {/* Status Header */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-line">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-full bg-success-soft text-success border border-success/30 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-6 h-6" />
                    </div>
                    <div>
                      <Badge variant="success" size="sm" className="font-bold uppercase tracking-wider mb-1">
                        Authentic Credential Verified
                      </Badge>
                      <h3 className="font-serif font-bold text-xl sm:text-2xl text-ink leading-tight">
                        Official Certificate of Participation
                      </h3>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 print:hidden">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handlePrint}
                      icon={Printer}
                      className="gap-1.5"
                    >
                      Print
                    </Button>
                  </div>
                </div>

                {/* Recipient Block */}
                <div className="p-6 rounded-[18px] bg-surface-2/60 border border-line text-center space-y-2">
                  <span className="text-xs uppercase tracking-widest text-muted font-semibold block">
                    This certifies that
                  </span>
                  <h4 className="font-serif font-bold text-2xl sm:text-3xl text-ink tracking-tight">
                    {certResult.student_name}
                  </h4>
                  <p className="text-xs sm:text-sm text-muted">
                    Department of {certResult.department}
                  </p>
                </div>

                {/* Event & Institution Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
                  <div className="p-4 rounded-[14px] bg-surface-2 border border-line space-y-1">
                    <span className="text-muted text-xs block">Event Session Title</span>
                    <strong className="text-ink font-serif text-base block">
                      {certResult.event_title}
                    </strong>
                    {certResult.speaker_name && (
                      <span className="text-xs text-muted block pt-1">
                        Keynote: {certResult.speaker_name} ({certResult.speaker_company || 'Industry Expert'})
                      </span>
                    )}
                  </div>

                  <div className="p-4 rounded-[14px] bg-surface-2 border border-line space-y-1">
                    <span className="text-muted text-xs block">Date of Session</span>
                    <div className="flex items-center gap-1.5 text-ink font-semibold">
                      <Calendar className="w-4 h-4 text-primary" />
                      <span>
                        {new Date(certResult.event_date).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <span className="text-xs text-muted block pt-1">
                      Conducted at Francis Xavier Engineering College Autonomous Campus
                    </span>
                  </div>
                </div>

                {/* Verification Metadata Footnote */}
                <div className="pt-4 border-t border-line flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-muted">
                  <div>
                    <span className="font-semibold text-ink">Issued By: </span>
                    <span>Francis Xavier Engineering College (Autonomous)</span>
                  </div>
                  <div>
                    <span className="font-semibold text-ink">Credential ID: </span>
                    <span className="font-mono text-ink font-bold">{certResult.certificate_code}</span>
                  </div>
                </div>
              </Card>
            ) : (
              /* Invalid Neutral Result Card (Strictly never reveals why) */
              <Card className="border border-line bg-surface rounded-[24px] p-8 text-center space-y-4 shadow-xs">
                <div className="w-12 h-12 rounded-full bg-surface-2 text-muted border border-line flex items-center justify-center mx-auto">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-serif font-bold text-lg text-ink">
                    No certificate matches this code
                  </h3>
                  <p className="text-xs text-muted max-w-md mx-auto leading-relaxed">
                    The credential code entered could not be verified in the institutional registry. Please re-check the 12-character code printed on the physical credential or scan the QR code.
                  </p>
                </div>
              </Card>
            )}
          </div>
        )}

        {/* Footer Navigation - Hidden on Print */}
        <div className="pt-6 border-t border-line flex flex-wrap items-center justify-between gap-4 text-xs print:hidden">
          <Link to="/events" className="inline-flex items-center min-h-[44px] py-2 text-primary hover:underline font-semibold">
            &larr; Browse Upcoming Campus Events
          </Link>
          <Link to="/contact" className="inline-flex items-center min-h-[44px] py-2 text-muted hover:text-ink transition-colors">
            Contact Examination & Certification Office
          </Link>
        </div>
      </PageContainer>
    </PageEnter>
  );
}
