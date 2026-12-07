import jsPDF from 'jspdf';
import { ACADEMY_CONFIG, getAcademicYear } from '@/config/academy';
import { saveBlobFile } from '@/utils/mobileDownload';

export interface ReportCardStudentInfo {
  id?: string;
  full_name: string;
  admission_number?: string;
  class?: string;
  father_name?: string;
  contact_number?: string;
  residency_type?: string | null;
  student_photo?: string;
}

export interface ReportCardMarkEntry {
  test_name: string;
  subject: string;
  marks_obtained: number;
  total_marks: number;
  test_date: string;
}

async function fetchImageDataUrl(url?: string): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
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

function computeGrade(pct: number): string {
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B+';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C+';
  if (pct >= 40) return 'C';
  return 'Needs Focus';
}

function getRemark(pct: number): string {
  if (pct >= 85) return 'Outstanding! Keep maintaining consistent exam discipline.';
  if (pct >= 70) return 'Very good progress. Practice timed papers to reach top ranks.';
  if (pct >= 50) return 'Satisfactory performance. Focus more on weaker subjects.';
  return 'Needs extra attention, regular practice, and doubt-clearing sessions.';
}

/**
 * Generates an A4 Portrait Consolidated Student Progress Report Card PDF (PTM)
 * combining manual marks and online mock test scores.
 */
export async function downloadReportCardPdf(
  student: ReportCardStudentInfo,
  marks: ReportCardMarkEntry[]
): Promise<void> {
  const [logoDataUrl, photoDataUrl] = await Promise.all([
    fetchImageDataUrl('/logo.png'),
    fetchImageDataUrl(student.student_photo),
  ]);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210
  const pageHeight = doc.internal.pageSize.getHeight(); // 297

  // Outer Frame
  doc.setDrawColor(0, 92, 85);
  doc.setLineWidth(1.2);
  doc.rect(8, 8, pageWidth - 16, pageHeight - 16);
  doc.setLineWidth(0.35);
  doc.rect(10, 10, pageWidth - 20, pageHeight - 20);

  // Header Banner
  doc.setFillColor(240, 253, 244);
  doc.rect(10.5, 10.5, pageWidth - 21, 28, 'F');
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'PNG', 14, 13.5, 21, 21);
  }
  const textX = logoDataUrl ? 39 : 15;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(0, 61, 56);
  doc.text(ACADEMY_CONFIG.name.toUpperCase(), textX, 20.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(ACADEMY_CONFIG.tagline, textX, 26);
  doc.text(`${ACADEMY_CONFIG.addressShort}  |  ${ACADEMY_CONFIG.primaryPhone}`, textX, 31);

  // Title Bar
  doc.setFillColor(0, 92, 85);
  doc.rect(10.5, 39, pageWidth - 21, 8.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(
    `STUDENT PROGRESS REPORT CARD (PTM) — ${getAcademicYear(false)}`,
    pageWidth / 2,
    44.8,
    { align: 'center' }
  );

  // Student Info Box + Photo
  doc.setDrawColor(203, 213, 225);
  doc.rect(14, 51, 152, 28);
  doc.rect(170, 51, 26, 28);
  if (photoDataUrl) {
    const fmt = photoDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
    doc.addImage(photoDataUrl, fmt, 170.5, 51.5, 25, 27);
  } else {
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text('PHOTO', 183, 66, { align: 'center' });
  }

  const profileRows: Array<[string, string, string, string]> = [
    ['Student Name:', student.full_name || '—', 'Admission No:', student.admission_number || '—'],
    ['Standard / Class:', student.class || '—', 'Father Name:', student.father_name || '—'],
    [
      'Stay Type:',
      student.residency_type === 'residential' ? 'Residential' : 'Non-Residential',
      'Mobile No:',
      student.contact_number || '—',
    ],
    ['Generated On:', new Date().toLocaleDateString('en-IN'), 'Academic Year:', getAcademicYear(false)],
  ];

  let py = 57;
  profileRows.forEach(([l1, v1, l2, v2]) => {
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(l1, 17, py);
    doc.text(l2, 92, py);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(String(v1).slice(0, 26), 44, py);
    doc.text(String(v2).slice(0, 26), 118, py);
    py += 6.2;
  });

  // Compute Overall Stats
  const validMarks = marks.filter((m) => m.total_marks > 0);
  const totalObtained = validMarks.reduce((s, m) => s + Number(m.marks_obtained), 0);
  const totalMax = validMarks.reduce((s, m) => s + Number(m.total_marks), 0);
  const overallPct = totalMax > 0 ? (totalObtained / totalMax) * 100 : 0;
  const overallGrade = computeGrade(overallPct);

  // KPI Strip
  const kpiY = 83;
  const kpis = [
    { label: 'ASSESSMENTS', val: String(validMarks.length) },
    { label: 'TOTAL SCORE', val: `${totalObtained} / ${totalMax}` },
    { label: 'OVERALL %', val: `${overallPct.toFixed(1)}%` },
    { label: 'GRADE', val: overallGrade },
  ];
  const boxW = 43.5;
  kpis.forEach((k, idx) => {
    const bx = 14 + idx * (boxW + 2.6);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.rect(bx, kpiY, boxW, 15, 'FD');
    doc.setFontSize(6.8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(k.label, bx + boxW / 2, kpiY + 5, { align: 'center' });
    doc.setFontSize(10.5);
    doc.setTextColor(0, 92, 85);
    doc.text(k.val, bx + boxW / 2, kpiY + 11.5, { align: 'center' });
  });

  // Subject Summary Table
  let y = 104;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('SUBJECT-WISE PERFORMANCE SUMMARY', 14, y);
  y += 3;

  doc.setFillColor(0, 92, 85);
  doc.rect(14, y, 182, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.text('SUBJECT', 17, y + 4.8);
  doc.text('TESTS', 92, y + 4.8, { align: 'center' });
  doc.text('MARKS', 124, y + 4.8, { align: 'center' });
  doc.text('AVERAGE', 156, y + 4.8, { align: 'center' });
  doc.text('GRADE', 184, y + 4.8, { align: 'center' });
  y += 7;

  const subjectMap = new Map<string, { count: number; obt: number; max: number }>();
  validMarks.forEach((m) => {
    const key = m.subject || 'General';
    const cur = subjectMap.get(key) || { count: 0, obt: 0, max: 0 };
    cur.count += 1;
    cur.obt += Number(m.marks_obtained);
    cur.max += Number(m.total_marks);
    subjectMap.set(key, cur);
  });

  const subjectEntries = Array.from(subjectMap.entries());
  if (subjectEntries.length === 0) {
    doc.setDrawColor(226, 232, 240);
    doc.rect(14, y, 182, 8);
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.text('No subject marks recorded yet.', 105, y + 5.2, { align: 'center' });
    y += 8;
  } else {
    subjectEntries.slice(0, 8).forEach(([subj, stats], idx) => {
      const avg = stats.max > 0 ? (stats.obt / stats.max) * 100 : 0;
      doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
      doc.rect(14, y, 182, 6.8, 'F');
      doc.setDrawColor(226, 232, 240);
      doc.rect(14, y, 182, 6.8);

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.text(subj.slice(0, 32), 17, y + 4.6);
      doc.setFont('helvetica', 'normal');
      doc.text(String(stats.count), 92, y + 4.6, { align: 'center' });
      doc.text(`${stats.obt} / ${stats.max}`, 124, y + 4.6, { align: 'center' });
      doc.text(`${avg.toFixed(1)}%`, 156, y + 4.6, { align: 'center' });
      doc.text(computeGrade(avg), 184, y + 4.6, { align: 'center' });
      y += 6.8;
    });
  }

  // Detailed Assessments List
  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('ASSESSMENT & MOCK TEST HISTORY', 14, y);
  y += 3;

  doc.setFillColor(15, 23, 42);
  doc.rect(14, y, 182, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7.8);
  doc.text('DATE', 17, y + 4.8);
  doc.text('TEST / MOCK EXAM', 43, y + 4.8);
  doc.text('SUBJECT', 122, y + 4.8);
  doc.text('SCORE', 162, y + 4.8, { align: 'center' });
  doc.text('%', 186, y + 4.8, { align: 'center' });
  y += 7;

  const maxDetailRows = Math.min(validMarks.length, 11);
  if (maxDetailRows === 0) {
    doc.setDrawColor(226, 232, 240);
    doc.rect(14, y, 182, 8);
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.text('No assessment records available.', 105, y + 5.2, { align: 'center' });
    y += 8;
  } else {
    validMarks.slice(0, maxDetailRows).forEach((m, idx) => {
      const pct = m.total_marks > 0 ? (m.marks_obtained / m.total_marks) * 100 : 0;
      doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
      doc.rect(14, y, 182, 6.5, 'F');
      doc.setDrawColor(226, 232, 240);
      doc.rect(14, y, 182, 6.5);

      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'normal');
      doc.text(new Date(m.test_date).toLocaleDateString('en-IN'), 17, y + 4.5);
      doc.setTextColor(15, 23, 42);
      doc.text(m.test_name.slice(0, 40), 43, y + 4.5);
      doc.text(m.subject.slice(0, 18), 122, y + 4.5);
      doc.text(`${m.marks_obtained}/${m.total_marks}`, 162, y + 4.5, { align: 'center' });
      doc.text(`${pct.toFixed(0)}%`, 186, y + 4.5, { align: 'center' });
      y += 6.5;
    });
  }

  // Remarks & Signatures Footer
  const remarkY = Math.max(y + 8, 246);
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(16, 185, 129);
  doc.rect(14, remarkY, 182, 14, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(0, 92, 85);
  doc.text("MENTOR'S REMARK:", 17, remarkY + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(getRemark(overallPct), 17, remarkY + 10.5);

  const sigY = 278;
  doc.setDrawColor(148, 163, 184);
  doc.line(16, sigY, 62, sigY);
  doc.line(82, sigY, 128, sigY);
  doc.line(148, sigY, 194, sigY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Class Teacher', 39, sigY + 4.5, { align: 'center' });
  doc.text('Parent / Guardian', 105, sigY + 4.5, { align: 'center' });
  doc.text('Principal', 171, sigY + 4.5, { align: 'center' });

  const safeName = student.full_name.replace(/[^a-zA-Z0-9]/g, '_');
  await saveBlobFile(doc.output('blob'), `${safeName}_Report_Card.pdf`);
}
