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
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, 105, 68, 'F');
  doc.setDrawColor(0, 92, 85);
  doc.setLineWidth(0.7);
  doc.rect(2, 2, 101, 64);

  // Header band
  doc.setFillColor(0, 92, 85);
  doc.rect(2, 2, 101, 14, 'F');

  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'PNG', 4.5, 3.5, 11, 11);
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(ACADEMY_CONFIG.name.toUpperCase(), 18, 8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.2);
  doc.text(`${ACADEMY_CONFIG.addressShort} | ${ACADEMY_CONFIG.primaryPhone}`, 18, 12.2);

  // Academic Year badge
  doc.setFillColor(220, 252, 231);
  doc.roundedRect(82, 4.5, 18.5, 5.5, 1, 1, 'F');
  doc.setTextColor(0, 92, 85);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.text(getAcademicYear(true), 91.25, 8.2, { align: 'center' });

  // Student Photo box
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.4);
  doc.rect(5, 19, 21, 26);
  if (photoDataUrl) {
    const imgFormat = photoDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
    doc.addImage(photoDataUrl, imgFormat, 5.4, 19.4, 20.2, 25.2);
  } else {
    doc.setFontSize(6);
    doc.setTextColor(148, 163, 184);
    doc.text('PHOTO', 15.5, 32.5, { align: 'center' });
  }

  // Details block
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(student.full_name.slice(0, 28), 29, 23);

  doc.setFontSize(7.2);
  doc.setTextColor(0, 92, 85);
  doc.text(
    `IDENTITY CARD  •  ${student.residency_type === 'residential' ? 'RESIDENTIAL' : 'DAY SCHOLAR'}`,
    29,
    27.2
  );

  const infoRows: Array<[string, string]> = [
    ['Adm No:', student.admission_number || 'N/A'],
    ['Class:', `Standard ${student.class || '—'}`],
    ['Father:', student.father_name || '—'],
    ['DOB:', student.date_of_birth ? new Date(student.date_of_birth).toLocaleDateString('en-IN') : '—'],
    ['Mobile:', student.contact_number || '—'],
  ];

  let y = 32;
  infoRows.forEach(([label, val]) => {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(7);
    doc.text(label, 29, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(String(val).slice(0, 26), 43, y);
    y += 4.5;
  });

  // Verification QR code on right
  if (qrDataUrl) {
    doc.addImage(qrDataUrl, 'PNG', 81, 20, 19, 19);
    doc.setFontSize(5.5);
    doc.setTextColor(100, 116, 139);
    doc.text('SCAN TO VERIFY', 90.5, 41, { align: 'center' });
  }

  // Footer strip
  doc.setDrawColor(226, 232, 240);
  doc.line(5, 56.5, 100, 56.5);
  doc.setFontSize(6);
  doc.setTextColor(100, 116, 139);
  doc.text('Carry this card inside the Academy campus & test halls.', 5, 61.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Principal / Authorised Sign', 99, 61.5, { align: 'right' });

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
