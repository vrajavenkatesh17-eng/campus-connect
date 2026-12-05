import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { certificateService } from '../../services/certificateService';
import { attendanceService } from '../../services/attendanceService';
import DashboardLayout from '../../components/layout/DashboardLayout';
import CertificateFlipCard from '../../components/certificates/CertificateFlipCard';
import Card, { CardHeader, CardTitle, CardContent } from '../../components/common/Card';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import { QRCodeCanvas } from 'qrcode.react';
import {
  FileText,
  Award,
  CheckCircle2,
  Download,
  ShieldCheck,
  Calendar,
  Building2,
  GraduationCap,
  Sparkles,
  ExternalLink,
  Copy,
  Clock,
  AlertCircle
} from 'lucide-react';

export default function StudentCertificatesPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const [issuedCertificates, setIssuedCertificates] = useState([]);
  const [attendedSessions, setAttendedSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [claimingEventId, setClaimingEventId] = useState(null);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [certs, attendance] = await Promise.all([
        certificateService.getMyCertificates(),
        attendanceService.getStudentAttendanceHistory(),
      ]);

      setIssuedCertificates(certs || []);

      // Filter attended sessions that have concluded and may be eligible for certificates
      const completedSessions = (attendance || []).filter((item) => {
        const ev = item.event;
        if (!ev) return false;
        const isEnded = ev.end_time ? new Date(ev.end_time) <= new Date() || ev.status === 'completed' : false;
        return isEnded;
      });
      setAttendedSessions(completedSessions);
    } catch (err) {
      console.error('Failed to load certificates:', err);
      showToast('Failed to load certificates.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleClaimCertificate = async (eventId) => {
    setClaimingEventId(eventId);
    try {
      const res = await certificateService.issueCertificate(eventId);
      if (res.success) {
        showToast(res.message || 'Certificate issued successfully!', 'success');
        await loadData();
      } else {
        showToast(res.message || 'Could not issue certificate.', 'warning');
      }
    } catch (err) {
      console.error('Claim error:', err);
      showToast(err.message || 'Failed to claim certificate.', 'error');
    } finally {
      setClaimingEventId(null);
    }
  };

  const handleDownloadPDF = (cert) => {
    try {
      const canvasEl = document.getElementById(`qr-canvas-${cert.certificate_code}`);
      const qrDataUrl = canvasEl ? canvasEl.toDataURL('image/png') : null;

      const certPayload = {
        certificate_code: cert.certificate_code,
        student_name: profile?.name || user?.email?.split('@')[0],
        department_name: profile?.departments?.name || profile?.department || 'Engineering',
        event_title: cert.event?.title || 'Technical Session',
        event_date: cert.event?.start_time,
        speaker_name: cert.event?.speaker?.name,
        speaker_designation: cert.event?.speaker?.designation,
        speaker_company: cert.event?.speaker?.company,
        issued_at: cert.issued_at,
      };

      certificateService.generateCertificatePDF(certPayload, qrDataUrl);
      showToast('Certificate PDF downloaded successfully!', 'success');
    } catch (err) {
      console.error('PDF generation error:', err);
      showToast('Failed to generate PDF.', 'error');
    }
  };

  const handleCopyLink = (code) => {
    const url = `${window.location.origin}/verify/${code}`;
    navigator.clipboard.writeText(url);
    showToast('Verification URL copied to clipboard!', 'info');
  };

  // Set of event IDs that already have an issued certificate
  const issuedEventIds = new Set(issuedCertificates.map((c) => c.event?.id || c.event_id));

  // Sessions eligible to claim
  const unissuedSessions = attendedSessions.filter((att) => att.event && !issuedEventIds.has(att.event.id));

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="py-24 flex flex-col items-center justify-center gap-3">
          <Spinner size="lg" />
          <p className="text-sm text-muted font-medium">Loading your verified participation certificates...</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Participation Certificates"
      subtitle="Institutional e-credentials generated for concluded, verified sessions • Francis Xavier Engineering College"
    >
      <div className="space-y-8">
        {/* Hidden QR Code Canvas container for crisp PDF generation */}
        <div aria-hidden="true" style={{ position: 'fixed', left: '-9999px', top: '-9999px' }}>
          {issuedCertificates.map((cert) => (
            <QRCodeCanvas
              key={cert.certificate_code}
              id={`qr-canvas-${cert.certificate_code}`}
              value={`${window.location.origin}/verify/${cert.certificate_code}`}
              size={200}
              level="M"
              title={`Verification QR code for ${cert.certificate_code}`}
            />
          ))}
        </div>

        {/* Unclaimed / Available to Claim Section */}
        {unissuedSessions.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-600 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-ink">
                  New Certificates Ready to Claim ({unissuedSessions.length})
                </h3>
                <p className="text-xs text-muted">
                  You have attended these concluded sessions. Claim your official autonomous credential.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              {unissuedSessions.map((item) => {
                const ev = item.event;
                const isClaiming = claimingEventId === ev.id;

                return (
                  <div
                    key={item.id}
                    className="bg-surface rounded-lg p-4 border border-amber-200/80 dark:border-amber-700/50 flex flex-col justify-between gap-3 shadow-xs"
                  >
                    <div>
                      <p className="text-xs font-bold text-ink line-clamp-1">{ev.title}</p>
                      <p className="text-xs text-muted flex items-center gap-1 mt-1">
                        <Calendar className="w-3.5 h-3.5 text-muted" />
                        {new Date(ev.start_time).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-line">
                      <span className="text-xs text-success font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Attendance Verified
                      </span>
                      <Button
                        size="sm"
                        variant="primary"
                        isLoading={isClaiming}
                        onClick={() => handleClaimCertificate(ev.id)}
                        icon={Award}
                      >
                        Claim Certificate
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Issued Certificates List */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-ink">
              Official Certificates ({issuedCertificates.length})
            </h2>
          </div>

          {issuedCertificates.length === 0 ? (
            <EmptyState
              title="No Certificates Issued Yet"
              description="Certificates are issued once you attend a guest lecture, submit your session feedback, and the event concludes."
              action={
                <Link to="/events">
                  <Button variant="primary" size="sm">
                    Explore Guest Lectures
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {issuedCertificates.map((cert) => (
                <CertificateFlipCard
                  key={cert.id}
                  certificate={cert}
                  studentName={profile?.name || user?.email?.split('@')[0]}
                  departmentName={profile?.departments?.name || profile?.department || 'Engineering'}
                  onDownload={handleDownloadPDF}
                  onCopyLink={handleCopyLink}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
