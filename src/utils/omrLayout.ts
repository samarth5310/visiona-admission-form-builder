export type OmrOption = 'A' | 'B' | 'C' | 'D';
export type OmrQuestionCount = 25 | 50 | 100;

export const OMR_OPTIONS: OmrOption[] = ['A', 'B', 'C', 'D'];

export const OMR_PAGE = {
  widthMm: 210,
  heightMm: 297,
  fiducialSizeMm: 7,
  // Centers of the 4 black corner alignment squares
  tl: { x: 16, y: 48 },
  tr: { x: 194, y: 48 },
  bl: { x: 16, y: 281 },
  br: { x: 194, y: 281 },
} as const;

export const OMR_SPAN = {
  widthMm: OMR_PAGE.tr.x - OMR_PAGE.tl.x, // 178 mm
  heightMm: OMR_PAGE.bl.y - OMR_PAGE.tl.y, // 233 mm
};

export interface OmrBubbleCoord {
  option: OmrOption;
  xMm: number;
  yMm: number;
  /** Normalized horizontal coordinate [0..1] between TL and TR fiducial centers */
  u: number;
  /** Normalized vertical coordinate [0..1] between TL and BL fiducial centers */
  v: number;
}

export interface OmrQuestionRow {
  questionNumber: number;
  qLabelXMm: number;
  yMm: number;
  radiusMm: number;
  bubbles: OmrBubbleCoord[];
}

/**
 * Generates exact shared coordinates for both printable PDF generation and
 * Canvas perspective-deskewed OMR bubble scanning.
 */
export function getOmrBubbleLayout(totalQuestions: OmrQuestionCount): OmrQuestionRow[] {
  const columns = totalQuestions === 100 ? 4 : 2;
  const rowsPerCol = totalQuestions === 25 ? 13 : 25;

  const contentLeftMm = 23;
  const contentRightMm = 187;
  const contentTopMm = 59;
  const contentBottomMm = 272;

  const colGapMm = columns === 4 ? 4 : 10;
  const colWidthMm = (contentRightMm - contentLeftMm - colGapMm * (columns - 1)) / columns;
  const rowStepMm = (contentBottomMm - contentTopMm) / rowsPerCol;
  const radiusMm = totalQuestions === 100 ? 2.15 : totalQuestions === 50 ? 2.5 : 2.9;

  const rows: OmrQuestionRow[] = [];

  for (let q = 1; q <= totalQuestions; q += 1) {
    const colIdx = Math.floor((q - 1) / rowsPerCol);
    const rowIdx = (q - 1) % rowsPerCol;

    const colStartX = contentLeftMm + colIdx * (colWidthMm + colGapMm);
    const yMm = contentTopMm + rowIdx * rowStepMm + rowStepMm * 0.5;
    const qLabelXMm = colStartX + 1.5;

    const firstBubbleX = colStartX + (columns === 4 ? 10.5 : 15);
    const bubbleSpacingMm = (colStartX + colWidthMm - 3 - firstBubbleX) / 3;

    const bubbles: OmrBubbleCoord[] = OMR_OPTIONS.map((option, optIdx) => {
      const xMm = firstBubbleX + optIdx * bubbleSpacingMm;
      return {
        option,
        xMm,
        yMm,
        u: (xMm - OMR_PAGE.tl.x) / OMR_SPAN.widthMm,
        v: (yMm - OMR_PAGE.tl.y) / OMR_SPAN.heightMm,
      };
    });

    rows.push({
      questionNumber: q,
      qLabelXMm,
      yMm,
      radiusMm,
      bubbles,
    });
  }

  return rows;
}
