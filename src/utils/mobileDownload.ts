import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Failed to encode file data'));
        return;
      }
      const commaIdx = reader.result.indexOf(',');
      resolve(commaIdx >= 0 ? reader.result.slice(commaIdx + 1) : reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read file blob'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Downloads or shares a generated Blob (PDF, CSV, JSON, image) reliably on both
 * web browsers and Capacitor Android/iOS native WebViews.
 */
export async function saveBlobFile(blob: Blob, filename: string): Promise<void> {
  const safeName = sanitizeFilename(filename);

  if (Capacitor.isNativePlatform()) {
    const base64Data = await blobToBase64(blob);

    // Best-effort copy into Documents/Visiona for local file-manager access
    try {
      await Filesystem.writeFile({
        path: `Visiona/${safeName}`,
        data: base64Data,
        directory: Directory.Documents,
        recursive: true,
      });
    } catch {
      // Scoped storage may restrict Documents on some Android versions; Cache + Share still works
    }

    const cacheResult = await Filesystem.writeFile({
      path: safeName,
      data: base64Data,
      directory: Directory.Cache,
      recursive: true,
    });

    await Share.share({
      title: safeName,
      url: cacheResult.uri,
      dialogTitle: `Open or Save ${safeName}`,
    });
    return;
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = safeName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Downloads a remote/signed file URL on native mobile via fetch + Share/Save,
 * falling back to opening externally if direct fetch is blocked.
 */
export async function saveRemoteFile(url: string, filename: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        const blob = await response.blob();
        await saveBlobFile(blob, filename);
        return;
      }
    } catch {
      // Fall back to direct tab open
    }
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Download failed');
    const blob = await response.blob();
    await saveBlobFile(blob, filename);
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
