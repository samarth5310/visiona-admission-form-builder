import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import jsPDF from 'jspdf';
import { QRCodeCanvas } from 'qrcode.react';
import { ACADEMY_CONFIG, getAcademicYear } from '@/config/academy';
import { saveBlobFile } from '@/utils/mobileDownload';

export interface PrintableStudentCardInfo {
  id: string;
  admission_number?: string;
  residency_type?: 'residential' | 'non_residential' | null;
  full_name: string;
  date_of_birth?: string;
  gender?: string;
  class: string;
  contact_number?: string;
  father_name?: string;
  student_photo?: string;
}

async function fetchImageAsDataUrl(url?: string): Promise<string | null> {
  if (!url) return null;
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function renderQrDataUrl(value: string, size = 180): string | null {
  try {
    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.left = '-9999px';
    container.style.top = '-9999px';
    document.body.appendChild(container);

    const root = createRoot(container);
    flushSync(() => {
      root.render(
        createElement(QRCodeCanvas, {
          value,
          size,
          marginSize: 1,
          bgColor: '#ffffff',
          fgColor: '#003d38',
          level: 'M',
        })
      );
    });

    const canvas = container.querySelector('canvas');
    const dataUrl = canvas ? canvas.toDataURL('image/png') : null;
    root.unmount();
    container.remove();
    return dataUrl;
  } catch {
    return null;
  }
}

/**
 * Generates an A6-sized printable Student ID Card PDF embedding `/logo.png`,
 * student photo (if available), and a verification QR code.
 */
export async function downloadStudentIdCardPdf(student: PrintableStudentCardInfo): Promise<void> {
  const [logoDataUrl, photoDataUrl] = await Promise.all([
    fetchImageAsDataUrl('/logo.png'),
    fetchImageAsDataUrl(student.student_photo),
  ]);

  const qrPayload = `VISIONA|ID|${student.admission_number || student.id}|${student.full_name}|STD:${student.class}`;
  const qrDataUrl = renderQrDataUrl(qrPayload, 160);

  // CR-80 scaled comfortably to 105mm x 68mm landscape ID card
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [105, 68],
  });

  // Outer card background & botanical border
  doc.setFillColor(236, 253, 246);
  doc.rect(0, 0, 105, 68, 'F');
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(2, 2, 101, 64, 2, 2, 'F');
  doc.setDrawColor(0, 92, 85);
  doc.setLineWidth(0.5);
  doc.roundedRect(2, 2, 101, 64, 2, 2);

  // Header band
  doc.setFillColor(0, 92, 85);
  doc.rect(2, 2, 101, 13, 'F');

  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'PNG', 4.5, 3.6, 9.5, 9.5);
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('VISIONA · STUDENT ID', 16, 7.6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.8);
  doc.text(`${ACADEMY_CONFIG.addressShort} | ${ACADEMY_CONFIG.primaryPhone}`, 16, 11.4);

  // Admission number chip on the right of the band
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(79, 4.4, 21.5, 5.6, 1.4, 1.4, 'F');
  doc.setTextColor(0, 92, 85);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.text(`ADM ${student.admission_number || '—'}`, 89.75, 8.2, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.4);
  doc.setTextColor(255, 255, 255);
  doc.text(getAcademicYear(true), 89.75, 12.4, { align: 'center' });

  // Student photo, framed to match the on-screen card
  doc.setFillColor(230, 248, 240);
  doc.roundedRect(5, 18.5, 21, 27, 1.5, 1.5, 'F');
  if (photoDataUrl) {
    const imgFormat = photoDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
    doc.addImage(photoDataUrl, imgFormat, 5.6, 19.1, 19.8, 25.8);
  } else {
    doc.setFontSize(5.6);
    doc.setTextColor(62, 73, 71);
    doc.text('PHOTO', 15.5, 32.5, { align: 'center' });
  }

  // Name and status line
  doc.setTextColor(16, 30, 26);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(student.full_name.slice(0, 26), 29.5, 23.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(62, 73, 71);
  doc.text(`Standard ${student.class || '—'}  ·  ${student.gender || '—'}`, 29.5, 27.4);

  const isResidential = student.residency_type === 'residential';
  const chipLabel = isResidential ? 'HOSTELLER' : 'DAY SCHOLAR';
  const chipWidth = doc.getTextWidth(chipLabel) + 5;
  doc.setFillColor(isResidential ? 225 : 225, isResidential ? 233 : 242, isResidential ? 255 : 234);
  doc.roundedRect(29.5, 29.4, chipWidth, 4.4, 1.1, 1.1, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.6);
  doc.setTextColor(isResidential ? 1 : 62, isResidential ? 66 : 73, isResidential ? 205 : 71);
  doc.text(chipLabel, 29.5 + chipWidth / 2, 32.4, { align: 'center' });

  // Fact rows with a label column
  const infoRows: Array<[string, string]> = [
    ['DOB', student.date_of_birth ? new Date(student.date_of_birth).toLocaleDateString('en-IN') : '—'],
    ['MOBILE', student.contact_number || '—'],
    ['FATHER', student.father_name || '—'],
  ];

  let y = 38.5;
  infoRows.forEach(([label, val]) => {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(62, 73, 71);
    doc.setFontSize(5.8);
    doc.text(label, 29.5, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(16, 30, 26);
    doc.setFontSize(7);
    doc.text(String(val).slice(0, 30), 42, y);
    y += 4.6;
  });

  // Verification QR on the right
  if (qrDataUrl) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(79.5, 18.5, 20, 23, 1.5, 1.5, 'F');
    doc.addImage(qrDataUrl, 'PNG', 81.5, 20, 16, 16);
    doc.setFontSize(5);
    doc.setTextColor(62, 73, 71);
    doc.text('SCAN TO VERIFY', 89.5, 39.6, { align: 'center' });
  }

  // Perforated footer strip
  doc.setDrawColor(189, 201, 198);
  doc.setLineWidth(0.3);
  doc.setLineDashPattern([1, 1], 0);
  doc.line(2, 54.5, 103, 54.5);
  doc.setLineDashPattern([], 0);
  doc.setFillColor(230, 248, 240);
  doc.rect(2, 54.5, 101, 11.5, 'F');
  doc.setFontSize(5.6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(62, 73, 71);
  doc.text('Carry this card inside the Academy campus & test halls.', 5, 60.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(16, 30, 26);
  doc.text('Principal / Authorised Sign', 100, 60.5, { align: 'right' });

  const safeName = student.full_name.replace(/[^a-zA-Z0-9]/g, '_');
  await saveBlobFile(doc.output('blob'), `${safeName}_ID_Card.pdf`);
}

/**
 * Generates an A5 landscape Entrance / Mock Exam Admit Card PDF with student photo and QR verification.
 */
export async function downloadAdmitCardPdf(
  student: PrintableStudentCardInfo,
  examTitle = 'Competitive Entrance Practice Examination',
  examSchedule = 'As notified by Academy Office'
): Promise<void> {
  const [logoDataUrl, photoDataUrl] = await Promise.all([
    fetchImageAsDataUrl('/logo.png'),
    fetchImageAsDataUrl(student.student_photo),
  ]);

  const rollNo = student.admission_number || student.id.slice(0, 8).toUpperCase();
  const qrPayload = `VISIONA|ADMIT|${rollNo}|${student.full_name}|STD:${student.class}`;
  const qrDataUrl = renderQrDataUrl(qrPayload, 180);

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a5', // 210 x 148 mm
  });

  // Outer borders
  doc.setDrawColor(0, 92, 85);
  doc.setLineWidth(1.2);
  doc.rect(6, 6, 198, 136);
  doc.setLineWidth(0.4);
  doc.rect(8, 8, 194, 132);

  // Header box
  doc.setFillColor(240, 253, 244);
  doc.rect(8.5, 8.5, 193, 26, 'F');
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'PNG', 12, 11, 20, 20);
  }

  const textX = logoDataUrl ? 36 : 14;
  doc.setTextColor(0, 61, 56);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(ACADEMY_CONFIG.name.toUpperCase(), textX, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(ACADEMY_CONFIG.tagline, textX, 23.5);
  doc.text(`${ACADEMY_CONFIG.addressShort}  |  ${ACADEMY_CONFIG.primaryPhone}`, textX, 28.5);

  // Title banner
  doc.setFillColor(0, 92, 85);
  doc.rect(8.5, 35, 193, 8.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(
    `ADMIT CARD — ${examTitle.toUpperCase()} (${getAcademicYear(false)})`,
    105,
    40.8,
    { align: 'center' }
  );

  // Candidate photo + QR column on right
  doc.setDrawColor(203, 213, 225);
  doc.rect(162, 47, 32, 38);
  if (photoDataUrl) {
    const imgFormat = photoDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
    doc.addImage(photoDataUrl, imgFormat, 162.6, 47.6, 30.8, 36.8);
  } else {
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text('CANDIDATE\nPHOTO', 178, 65, { align: 'center' });
  }

  if (qrDataUrl) {
    doc.addImage(qrDataUrl, 'PNG', 165.5, 88, 25, 25);
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`ROLL: ${rollNo}`, 178, 116, { align: 'center' });
  }

  // Details table on left
  const rows: Array<[string, string]> = [
    ['Roll / Admission No', rollNo],
    ['Candidate Name', student.full_name],
    ['Father / Guardian', student.father_name || '—'],
    ['Standard / Batch', `${student.class || '—'} (${student.residency_type === 'residential' ? 'Residential' : 'Non-Residential'})`],
    ['Date of Birth', student.date_of_birth ? new Date(student.date_of_birth).toLocaleDateString('en-IN') : '—'],
    ['Registered Mobile', student.contact_number || '—'],
    ['Exam Centre', `${ACADEMY_CONFIG.name}, ${ACADEMY_CONFIG.addressShort}`],
    ['Schedule', examSchedule],
  ];

  let rowY = 48;
  rows.forEach(([label, value], idx) => {
    doc.setFillColor(idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 250 : 255, idx % 2 === 0 ? 252 : 255);
    doc.rect(13, rowY, 143, 7.5, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.rect(13, rowY, 143, 7.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(label, 16, rowY + 5);

    doc.setFont('helvetica', idx === 0 || idx === 1 ? 'bold' : 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(String(value).slice(0, 46), 58, rowY + 5);
    rowY += 7.5;
  });

  // Instructions
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(0, 92, 85);
  doc.text('IMPORTANT INSTRUCTIONS:', 13, 115);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(71, 85, 105);
  doc.text('1. Report at the examination hall at least 20 minutes prior to the scheduled time with this Admit Card.', 13, 120);
  doc.text('2. Electronic gadgets, calculators, and smartwatches are strictly prohibited inside the exam room.', 13, 124.2);

  // Signatures
  doc.setDrawColor(148, 163, 184);
  doc.line(15, 134, 62, 134);
  doc.line(150, 134, 195, 134);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text("Candidate's Signature", 38.5, 138, { align: 'center' });
  doc.text('Controller of Examinations', 172.5, 138, { align: 'center' });

  const safeName = student.full_name.replace(/[^a-zA-Z0-9]/g, '_');
  await saveBlobFile(doc.output('blob'), `${safeName}_Admit_Card.pdf`);
}
