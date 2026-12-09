import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

// Keep in sync with ota/latest.json when releasing new OTA bundles
export const BUILTIN_BUNDLE_VERSION = '1.0.1';

const DEFAULT_OTA_MANIFEST_URL =
  'https://raw.githubusercontent.com/samarth5310/visiona-admission-form-builder/main/ota/latest.json';

interface OtaManifest {
  version: string;
  url: string;
  notes?: string;
}

const compareSemver = (a: string, b: string): number => {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
};

let initialized = false;

/**
 * Initializes offline-capable OTA updates on native Android/iOS builds.
 * Marks the current bundle ready, then checks for a newer zipped dist bundle
 * in the background without blocking offline startup.
 */
export async function initOtaUpdater(
  onUpdateReady?: (version: string) => void
): Promise<void> {
  if (!Capacitor.isNativePlatform() || initialized) {
    return;
  }
  initialized = true;

  try {
    await CapacitorUpdater.notifyAppReady();
  } catch (err) {
    console.warn('CapacitorUpdater notifyAppReady failed:', err);
  }

  try {
    const manifestUrl =
      import.meta.env.VITE_OTA_MANIFEST_URL || DEFAULT_OTA_MANIFEST_URL;

    const currentInfo = await CapacitorUpdater.current();
    const activeVersion =
      !currentInfo.bundle?.version || currentInfo.bundle.version === 'builtin'
        ? BUILTIN_BUNDLE_VERSION
        : currentInfo.bundle.version;

    const res = await fetch(manifestUrl, { cache: 'no-store' });
    if (!res.ok) return;

    const manifest = (await res.json()) as OtaManifest;
    if (!manifest?.version || !manifest?.url) return;

    if (compareSemver(manifest.version, activeVersion) <= 0) {
      return;
    }

    const bundle = await CapacitorUpdater.download({
      url: manifest.url,
      version: manifest.version,
    });

    await CapacitorUpdater.set({ id: bundle.id });
    onUpdateReady?.(manifest.version);
  } catch (err) {
    // Expected when offline or manifest is not yet published; continue silently
    console.debug('OTA check skipped:', err);
  }
}
