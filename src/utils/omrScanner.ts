import { getOmrBubbleLayout, OMR_SPAN, OmrOption, OmrQuestionCount } from '@/utils/omrLayout';

export interface NormalizedPoint {
  x: number; // 0..1 of image width
  y: number; // 0..1 of image height
}

export interface OmrCorners {
  tl: NormalizedPoint;
  tr: NormalizedPoint;
  bl: NormalizedPoint;
  br: NormalizedPoint;
}

export interface OmrQuestionDetection {
  questionNumber: number;
  detected: OmrOption | null;
  ambiguous: boolean;
  bubblePoints: Record<OmrOption, NormalizedPoint>;
  scores: Record<OmrOption, number>;
}

export interface OmrScanResult {
  corners: OmrCorners;
  autoDetectedCorners: boolean;
  questions: OmrQuestionDetection[];
  imageWidth: number;
  imageHeight: number;
}

/**
 * Parses a teacher's formatted answer key string into an ordered array of options.
 * Supports:
 *  - Compact string: "ABCDABCD..."
 *  - Numbered pairs: "1:A, 2:B, 3:C" / "1. A 2. B" / "1-A\n2-B"
 */
export function parseAnswerKeyInput(
  raw: string,
  totalQuestions: OmrQuestionCount
): { answers: OmrOption[]; error?: string } {
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed) {
    return { answers: [], error: 'Please enter the answer key.' };
  }

  // Check if numbered format (e.g. "1:A", "1. A", "1-A", "1 A")
  const pairRegex = /(\d+)\s*[:.\-\s]\s*([ABCD])/g;
  const pairMatches = Array.from(trimmed.matchAll(pairRegex));

  if (pairMatches.length >= Math.min(5, totalQuestions)) {
    const result: (OmrOption | null)[] = Array(totalQuestions).fill(null);
    for (const m of pairMatches) {
      const qNum = parseInt(m[1], 10);
      const opt = m[2] as OmrOption;
      if (qNum >= 1 && qNum <= totalQuestions) {
        result[qNum - 1] = opt;
      }
    }
    const missing = result
      .map((val, idx) => (val === null ? idx + 1 : null))
      .filter((n): n is number => n !== null);
    if (missing.length > 0) {
      return {
        answers: [],
        error: `Missing answers for question(s): ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? '…' : ''}`,
      };
    }
    return { answers: result as OmrOption[] };
  }

  // Compact A/B/C/D string
  const letters = trimmed.replace(/[^ABCD]/g, '').split('') as OmrOption[];
  if (letters.length !== totalQuestions) {
    return {
      answers: [],
      error: `Expected ${totalQuestions} answers (A–D), found ${letters.length}.`,
    };
  }
  return { answers: letters };
}

/**
 * Solves an 8x8 linear system (Gaussian elimination) to compute a 3x3
 * perspective homography matrix mapping unit square [0,1]x[0,1] -> image (x, y).
 */
function computeUnitSquareHomography(corners: OmrCorners, w: number, h: number): number[] {
  const dst = [
    { x: corners.tl.x * w, y: corners.tl.y * h },
    { x: corners.tr.x * w, y: corners.tr.y * h },
    { x: corners.br.x * w, y: corners.br.y * h },
    { x: corners.bl.x * w, y: corners.bl.y * h },
  ];
  const src = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ];

  // Build 8x9 augmented matrix for h0..h7 (h8 = 1)
  const A: number[][] = [];
  for (let i = 0; i < 4; i += 1) {
    const sx = src[i].x;
    const sy = src[i].y;
    const dx = dst[i].x;
    const dy = dst[i].y;
    A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy, dx]);
    A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy, dy]);
  }

  for (let col = 0; col < 8; col += 1) {
    let pivotRow = col;
    for (let r = col + 1; r < 8; r += 1) {
      if (Math.abs(A[r][col]) > Math.abs(A[pivotRow][col])) {
        pivotRow = r;
      }
    }
    [A[col], A[pivotRow]] = [A[pivotRow], A[col]];
    const pivot = A[col][col] || 1e-9;
    for (let c = col; c <= 8; c += 1) {
      A[col][c] /= pivot;
    }
    for (let r = 0; r < 8; r += 1) {
      if (r === col) continue;
      const factor = A[r][col];
      for (let c = col; c <= 8; c += 1) {
        A[r][c] -= factor * A[col][c];
      }
    }
  }

  return [
    A[0][8], A[1][8], A[2][8],
    A[3][8], A[4][8], A[5][8],
    A[6][8], A[7][8], 1,
  ];
}

function projectPoint(H: number[], u: number, v: number): { x: number; y: number } {
  const denom = H[6] * u + H[7] * v + H[8] || 1e-6;
  return {
    x: (H[0] * u + H[1] * v + H[2]) / denom,
    y: (H[3] * u + H[4] * v + H[5]) / denom,
  };
}

/**
 * Searches each quadrant for the printed black square fiducial marker.
 */
function detectCornerFiducials(
  gray: Uint8Array,
  w: number,
  h: number
): { corners: OmrCorners; foundAll: boolean } {
  const step = Math.max(2, Math.round(w / 320));
  const halfBox = Math.max(4, Math.round(w * 0.014)); // ~7mm on 210mm page
  const outerRing = Math.round(halfBox * 1.9);

  const findBestInRegion = (
    xMin: number,
    xMax: number,
    yMin: number,
    yMax: number,
    idealX: number,
    idealY: number
  ): { pt: NormalizedPoint; confidence: number } => {
    let bestScore = -Infinity;
    let bestX = idealX;
    let bestY = idealY;

    for (let y = yMin; y <= yMax; y += step) {
      for (let x = xMin; x <= xMax; x += step) {
        // Sample inner square darkness vs outer ring brightness
        let innerSum = 0;
        let innerCount = 0;
        for (let dy = -halfBox; dy <= halfBox; dy += 2) {
          const py = y + dy;
          if (py < 0 || py >= h) continue;
          const rowOffset = py * w;
          for (let dx = -halfBox; dx <= halfBox; dx += 2) {
            const px = x + dx;
            if (px < 0 || px >= w) continue;
            innerSum += gray[rowOffset + px];
            innerCount += 1;
          }
        }
        if (innerCount === 0) continue;
        const innerMean = innerSum / innerCount;
        if (innerMean > 135) continue; // Not dark enough to be black square

        let ringSum = 0;
        let ringCount = 0;
        for (let dy = -outerRing; dy <= outerRing; dy += 3) {
          const py = y + dy;
          if (py < 0 || py >= h) continue;
          const rowOffset = py * w;
          for (let dx = -outerRing; dx <= outerRing; dx += 3) {
            if (Math.abs(dx) <= halfBox + 1 && Math.abs(dy) <= halfBox + 1) continue;
            const px = x + dx;
            if (px < 0 || px >= w) continue;
            ringSum += gray[rowOffset + px];
            ringCount += 1;
          }
        }
        const ringMean = ringCount > 0 ? ringSum / ringCount : 220;
        const contrast = ringMean - innerMean;
        const distPenalty =
          (Math.hypot(x - idealX, y - idealY) / Math.max(w, h)) * 35;
        const score = contrast - distPenalty;

        if (score > bestScore) {
          bestScore = score;
          bestX = x;
          bestY = y;
        }
      }
    }

    return {
      pt: { x: bestX / w, y: bestY / h },
      confidence: bestScore,
    };
  };

  const tl = findBestInRegion(
    Math.round(w * 0.02),
    Math.round(w * 0.28),
    Math.round(h * 0.05),
    Math.round(h * 0.35),
    Math.round(w * 0.08),
    Math.round(h * 0.16)
  );
  const tr = findBestInRegion(
    Math.round(w * 0.72),
    Math.round(w * 0.98),
    Math.round(h * 0.05),
    Math.round(h * 0.35),
    Math.round(w * 0.92),
    Math.round(h * 0.16)
  );
  const bl = findBestInRegion(
    Math.round(w * 0.02),
    Math.round(w * 0.28),
    Math.round(h * 0.68),
    Math.round(h * 0.97),
    Math.round(w * 0.08),
    Math.round(h * 0.94)
  );
  const br = findBestInRegion(
    Math.round(w * 0.72),
    Math.round(w * 0.98),
    Math.round(h * 0.68),
    Math.round(h * 0.97),
    Math.round(w * 0.92),
    Math.round(h * 0.94)
  );

  const foundAll =
    tl.confidence > 45 &&
    tr.confidence > 45 &&
    bl.confidence > 45 &&
    br.confidence > 45;

  return {
    corners: {
      tl: tl.confidence > 45 ? tl.pt : { x: 0.08, y: 0.16 },
      tr: tr.confidence > 45 ? tr.pt : { x: 0.92, y: 0.16 },
      bl: bl.confidence > 45 ? bl.pt : { x: 0.08, y: 0.94 },
      br: br.confidence > 45 ? br.pt : { x: 0.92, y: 0.94 },
    },
    foundAll,
  };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load captured OMR image.'));
    img.src = src;
  });
}

/**
 * Processes an OMR sheet image on an offscreen Canvas, auto-detects or uses
 * provided corner fiducials, deskews via perspective homography, and reads all
 * A–D bubbles.
 */
export async function scanOmrImage(
  imageSrc: string,
  totalQuestions: OmrQuestionCount,
  overrideCorners?: OmrCorners
): Promise<OmrScanResult> {
  const img = await loadImageElement(imageSrc);
  const targetWidth = Math.min(960, Math.max(540, img.naturalWidth || img.width));
  const scale = targetWidth / (img.naturalWidth || img.width || 1);
  const w = Math.round(targetWidth);
  const h = Math.round((img.naturalHeight || img.height) * scale);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  const gray = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < gray.length; i += 1, p += 4) {
    gray[i] = Math.round(data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114);
  }

  const detected = overrideCorners
    ? { corners: overrideCorners, foundAll: true }
    : detectCornerFiducials(gray, w, h);

  const H = computeUnitSquareHomography(detected.corners, w, h);
  const layout = getOmrBubbleLayout(totalQuestions);

  // Estimate pixel radius per mm from top span
  const topSpanPx = Math.hypot(
    (detected.corners.tr.x - detected.corners.tl.x) * w,
    (detected.corners.tr.y - detected.corners.tl.y) * h
  );
  const pxPerMm = topSpanPx / OMR_SPAN.widthMm;

  const questions: OmrQuestionDetection[] = layout.map((row) => {
    const bubbleRadiusPx = Math.max(3, Math.round(row.radiusMm * pxPerMm * 0.72));
    const outerRadiusPx = Math.max(bubbleRadiusPx + 3, Math.round(row.radiusMm * pxPerMm * 1.45));

    const bubblePoints = {} as Record<OmrOption, NormalizedPoint>;
    const scores = {} as Record<OmrOption, number>;

    for (const b of row.bubbles) {
      const pt = projectPoint(H, b.u, b.v);
      bubblePoints[b.option] = {
        x: Math.max(0, Math.min(1, pt.x / w)),
        y: Math.max(0, Math.min(1, pt.y / h)),
      };

      const cx = Math.round(pt.x);
      const cy = Math.round(pt.y);

      let innerSum = 0;
      let innerCount = 0;
      let bgSum = 0;
      let bgCount = 0;

      const r2 = bubbleRadiusPx * bubbleRadiusPx;
      const out2 = outerRadiusPx * outerRadiusPx;

      for (let dy = -outerRadiusPx; dy <= outerRadiusPx; dy += 1) {
        const py = cy + dy;
        if (py < 0 || py >= h) continue;
        const rowOff = py * w;
        for (let dx = -outerRadiusPx; dx <= outerRadiusPx; dx += 1) {
          const px = cx + dx;
          if (px < 0 || px >= w) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 <= r2) {
            innerSum += gray[rowOff + px];
            innerCount += 1;
          } else if (d2 <= out2) {
            bgSum += gray[rowOff + px];
            bgCount += 1;
          }
        }
      }

      const innerMean = innerCount > 0 ? innerSum / innerCount : 255;
      const bgMean = bgCount > 0 ? bgSum / bgCount : 240;
      // Positive score = how much darker inside the bubble compared to its local paper ring
      scores[b.option] = Math.max(0, Math.round(bgMean - innerMean));
    }

    const sorted = (Object.entries(scores) as [OmrOption, number][]).sort(
      (a, b) => b[1] - a[1]
    );
    const [topOpt, topScore] = sorted[0];
    const [, secondScore] = sorted[1];

    let detectedOption: OmrOption | null = null;
    let ambiguous = false;

    if (topScore >= 20) {
      detectedOption = topOpt;
      if (secondScore >= 18 && secondScore >= topScore * 0.78) {
        ambiguous = true;
      }
    }

    return {
      questionNumber: row.questionNumber,
      detected: detectedOption,
      ambiguous,
      bubblePoints,
      scores,
    };
  });

  return {
    corners: detected.corners,
    autoDetectedCorners: detected.foundAll,
    questions,
    imageWidth: w,
    imageHeight: h,
  };
}
