/**
 * Campus Connect — FXEC Autonomous Event Management System
 * Student Activity Statement PDF Exporter (S-CAL Section 6).
 */

import { jsPDF } from 'jspdf';
import { formatIstFullDate } from './calendarExport';

/**
 * Generates an official A4 portrait Student Activity Statement PDF listing verified attended events.
 */
export function downloadActivityStatementPDF({
  profile,
  user,
  records = [],
  academicYearFilter = 'all',
}) {
  if (!Array.isArray(records) || records.length === 0) {
    throw new Error('No verified attendance records available to export.');
  }

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const usableWidth = pageWidth - margin * 2;

  const statementDate = new Date();
  const dateCompact = statementDate.toISOString().slice(0, 10).replace(/-/g, '');
  const randomSuffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const statementId = `FXEC-STMT-${dateCompact}-${randomSuffix}`;
  const generatedLabel = formatIstFullDate(statementDate);

  const studentName = (profile?.name || user?.user_metadata?.full_name || 'Student').trim();
  const registerNumber = profile?.register_number || 'N/A';
  const deptName = profile?.departments?.name || profile?.departments?.code || 'Engineering';
  const totalPoints = records.reduce((acc, r) => acc + (r.points_earned || 0), 0);
  const certCount = records.filter((r) => Boolean(r.certificate_code)).length;

  doc.setProperties({
    title: `Activity Statement - ${studentName}`,
    subject: 'Verified Co-Curricular & Guest Lecture Attendance Statement',
    author: 'Francis Xavier Engineering College - Campus Connect',
    creator: 'Campus Connect Autonomous System',
  });

  // Navy Header Banner + Gold Hairline
  doc.setFillColor(11, 31, 68); // #0B1F44 navy-deep
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setFillColor(241, 185, 55); // #F1B937 gold hairline
  doc.rect(0, 28, pageWidth, 1.2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('FRANCIS XAVIER ENGINEERING COLLEGE', margin, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('An Autonomous Institution | Tirunelveli - 627003, Tamil Nadu', margin, 18);
  doc.text('Official Student Activity & Attendance Statement', margin, 23);

  doc.setFontSize(8);
  doc.text(`Statement ID: ${statementId}`, pageWidth - margin, 12, { align: 'right' });
  doc.text(`Generated: ${generatedLabel}`, pageWidth - margin, 18, { align: 'right' });
  doc.text(
    `Academic Scope: ${academicYearFilter === 'all' ? 'All Academic Years' : `AY ${academicYearFilter}`}`,
    pageWidth - margin,
    23,
    { align: 'right' }
  );

  // Student Details Summary Box
  let y = 37;
  doc.setFillColor(247, 248, 251);
  doc.setDrawColor(220, 226, 238);
  doc.roundedRect(margin, y, usableWidth, 24, 3, 3, 'FD');

  doc.setTextColor(14, 26, 51);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Student Name: ${studentName}`, margin + 4, y + 7);
  doc.text(`Register No: ${registerNumber}`, pageWidth - margin - 4, y + 7, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(91, 103, 129);
  doc.text(`Department: ${deptName}`, margin + 4, y + 14);
  doc.text(
    `Events Attended: ${records.length}   |   Certificates: ${certCount}   |   Total Points: ${totalPoints}`,
    margin + 4,
    y + 20
  );

  y += 32;

  // Table Headers
  const cols = [
    { label: 'Date', width: 26 },
    { label: 'Event Title', width: 58 },
    { label: 'Speaker / Org', width: 40 },
    { label: 'Venue', width: 32 },
    { label: 'Pts', width: 12 },
    { label: 'Cert ID', width: usableWidth - 168 },
  ];

  const drawHeader = (posY) => {
    doc.setFillColor(20, 82, 158);
    doc.rect(margin, posY, usableWidth, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);

    let x = margin + 2;
    for (const c of cols) {
      doc.text(c.label, x, posY + 5.5);
      x += c.width;
    }
    return posY + 8;
  };

  y = drawHeader(y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);

  records.forEach((rec, idx) => {
    if (y > pageHeight - 24) {
      doc.addPage();
      y = drawHeader(16);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
    }

    if (idx % 2 === 1) {
      doc.setFillColor(247, 248, 251);
      doc.rect(margin, y, usableWidth, 8.5, 'F');
    }

    doc.setDrawColor(220, 226, 238);
    doc.line(margin, y + 8.5, margin + usableWidth, y + 8.5);

    const dateStr = new Date(rec.start_time).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: '2-digit',
    });

    const speakerStr = rec.speaker_name
      ? `${rec.speaker_name}${rec.speaker_company ? ` (${rec.speaker_company})` : ''}`
      : 'Institutional Session';

    const rowValues = [
      dateStr,
      rec.title || 'Event',
      speakerStr,
      rec.venue_name || 'FXEC',
      String(rec.points_earned || 0),
      rec.certificate_code || '—',
    ];

    doc.setTextColor(14, 26, 51);
    let x = margin + 2;
    rowValues.forEach((val, colIdx) => {
      const clipped = doc.splitTextToSize(String(val), cols[colIdx].width - 3)[0] || '';
      doc.text(clipped, x, y + 5.6);
      x += cols[colIdx].width;
    });

    y += 8.5;
  });

  // Footer verification block
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(91, 103, 129);
    doc.text(
      `Verified by FXEC Campus Connect | Statement ${statementId} | Page ${i} of ${pageCount}`,
      pageWidth / 2,
      pageHeight - 8,
      { align: 'center' }
    );
  }

  doc.save(`fxec_activity_statement_${dateCompact}.pdf`);
  return statementId;
}
