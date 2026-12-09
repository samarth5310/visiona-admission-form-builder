import jsPDF from 'jspdf';
import { getOmrBubbleLayout, OMR_PAGE, OMR_SPAN, OmrQuestionCount } from '@/utils/omrLayout';
import { saveBlobFile } from '@/utils/mobileDownload';

export interface OmrSheetPdfOptions {
  totalQuestions: OmrQuestionCount;
  testName?: string;
  subject?: string;
}

/**
 * Generates a standardized A4 printable OMR sheet PDF with 4 black corner
 * fiducial alignment markers matching `omrScanner.ts`.
 */
export async function downloadOmrSheetPdf({
  totalQuestions,
  testName,
  subject,
}: OmrSheetPdfOptions): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { widthMm, fiducialSizeMm, tl, tr, bl, br } = OMR_PAGE;

  // Header branding
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(0, 92, 85);
  doc.text('VISIONA EDUCATION ACADEMY', widthMm / 2, 13, { align: 'center' });

  doc.setFontSize(10.5);
  doc.setTextColor(30, 41, 59);
  doc.text(
    `OMR ANSWER SHEET (${totalQuestions} QUESTIONS)`,
    widthMm / 2,
    19,
    { align: 'center' }
  );

  // Student info box
  doc.setDrawColor(180, 190, 195);
  doc.setLineWidth(0.35);
  doc.roundedRect(14, 23, widthMm - 28, 17, 2, 2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Student Name: ______________________________________', 18, 29.5);
  doc.text('Adm No / Class: ____________________', 124, 29.5);
  doc.text(
    `Test: ${testName?.trim() ? testName.trim().slice(0, 32) : '___________________________'}`,
    18,
    36
  );
  doc.text(
    `Subject: ${subject?.trim() ? subject.trim().slice(0, 20) : '_______________'}   Date: ___/___/20__`,
    102,
    36
  );

  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'INSTRUCTIONS: Darken one circle completely with a black/blue pen. Keep the 4 black corner squares visible while scanning.',
    widthMm / 2,
    43.5,
    { align: 'center' }
  );

  // 4 black corner fiducial alignment squares
  const half = fiducialSizeMm / 2;
  doc.setFillColor(0, 0, 0);
  [tl, tr, bl, br].forEach((pt) => {
    doc.rect(pt.x - half, pt.y - half, fiducialSizeMm, fiducialSizeMm, 'F');
  });

  // Subtle dashed guide frame inside fiducials
  doc.setDrawColor(215, 222, 226);
  doc.setLineWidth(0.25);
  doc.rect(tl.x + 5, tl.y + 4, OMR_SPAN.widthMm - 10, OMR_SPAN.heightMm - 8);

  // Render question rows and A-D bubbles
  const rows = getOmrBubbleLayout(totalQuestions);
  const columns = totalQuestions === 100 ? 4 : 2;
  const rowsPerCol = totalQuestions === 25 ? 13 : 25;

  // Column option headers (A B C D)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(columns === 4 ? 7.5 : 8.5);
  doc.setTextColor(0, 92, 85);
  for (let c = 0; c < columns; c += 1) {
    const firstRow = rows[c * rowsPerCol];
    if (!firstRow) continue;
    firstRow.bubbles.forEach((b) => {
      doc.text(b.option, b.xMm, 56, { align: 'center' });
    });
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(columns === 4 ? 7.2 : 8.2);
  rows.forEach((row) => {
    doc.setTextColor(30, 41, 59);
    doc.text(`${row.questionNumber}.`, row.qLabelXMm, row.yMm + 1.1);

    doc.setDrawColor(71, 85, 105);
    doc.setLineWidth(0.32);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(columns === 4 ? 6.2 : 7);
    doc.setTextColor(120, 130, 145);

    row.bubbles.forEach((b) => {
      doc.circle(b.xMm, row.yMm, row.radiusMm, 'S');
      doc.text(b.option, b.xMm, row.yMm + 0.85, { align: 'center' });
    });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(columns === 4 ? 7.2 : 8.2);
  });

  const safeName = (testName || `OMR_${totalQuestions}Q`)
    .replace(/[^a-z0-9_-]+/gi, '_')
    .replace(/^_+|_+$/g, '');
  const blob = doc.output('blob');
  await saveBlobFile(blob, `Visiona_${safeName}_${totalQuestions}Q.pdf`);
}
