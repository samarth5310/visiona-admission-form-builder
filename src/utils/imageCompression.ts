/**
 * Default upload limits for admission and student document uploads.
 */
export const MAX_DOCUMENT_IMAGE_BYTES = 150 * 1024; // 150KB target after compression
export const MAX_DOCUMENT_PDF_BYTES = 1024 * 1024; // 1MB cap for non-image PDFs
export const MAX_RAW_INPUT_BYTES = 10 * 1024 * 1024; // 10MB safety ceiling for raw camera images

const loadImage = (file: File): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(objectUrl);
      reject(err);
    };
    img.src = objectUrl;
  });

const canvasToJpegBlob = (canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> =>
  new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality);
  });

/**
 * Automatically downscales and compresses image files in the browser so phone photos
 * and scanned documents fit comfortably under `maxBytes` without manual resizing.
 * Non-image files (e.g., PDFs) are returned as-is if within `MAX_DOCUMENT_PDF_BYTES`.
 */
export async function prepareDocumentFile(
  file: File,
  maxImageBytes: number = MAX_DOCUMENT_IMAGE_BYTES
): Promise<{ file: File; compressed: boolean }> {
  if (file.size > MAX_RAW_INPUT_BYTES) {
    throw new Error('File exceeds the 10MB maximum input limit.');
  }

  const isImage = file.type.startsWith('image/');
  if (!isImage) {
    if (file.size > MAX_DOCUMENT_PDF_BYTES) {
      throw new Error(`PDF file size must be under ${Math.round(MAX_DOCUMENT_PDF_BYTES / 1024)}KB.`);
    }
    return { file, compressed: false };
  }

  if (file.size <= maxImageBytes) {
    return { file, compressed: false };
  }

  const img = await loadImage(file);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image compression is unavailable in this browser.');
  }

  let scale = Math.min(1, 1400 / Math.max(img.width, img.height, 1));
  let bestBlob: Blob | null = null;

  for (let pass = 0; pass < 4; pass++) {
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    for (const quality of [0.82, 0.68, 0.54, 0.42]) {
      const blob = await canvasToJpegBlob(canvas, quality);
      if (!blob) continue;
      bestBlob = blob;
      if (blob.size <= maxImageBytes) {
        const baseName = file.name.replace(/\.[^.]+$/, '');
        return {
          file: new File([blob], `${baseName}.jpg`, {
            type: 'image/jpeg',
            lastModified: Date.now(),
          }),
          compressed: true,
        };
      }
    }

    scale *= 0.72;
  }

  if (bestBlob && bestBlob.size <= maxImageBytes * 1.5) {
    const baseName = file.name.replace(/\.[^.]+$/, '');
    return {
      file: new File([bestBlob], `${baseName}.jpg`, {
        type: 'image/jpeg',
        lastModified: Date.now(),
      }),
      compressed: true,
    };
  }

  throw new Error(
    `Could not compress image under ${Math.round(maxImageBytes / 1024)}KB. Please choose a clearer or smaller scan.`
  );
}
