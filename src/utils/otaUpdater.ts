import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

// Keep in sync with ota/latest.json when releasing new OTA bundles
export const BUILTIN_BUNDLE_VERSION = '1.0.6';

const DEFAULT_OTA_MANIFEST_URL =
  'https://raw.githubusercontent.com/samarth5310/visiona-admission-form-builder/main/ota/latest.json';

interface OtaManifest {
  version: string;
  url: string;
  notes?: string;
}

export interface OtaUpdateReady {
  version: string;
  bundleId: string;
  notes?: string;
}

export interface OtaCheckResult {
  status: 'web' | 'up-to-date' | 'downloaded' | 'error';
  activeVersion: string;
  latestVersion?: string;
  bundleId?: string;
  notes?: string;
  error?: string;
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

export async function getActiveOtaVersion(): Promise<string> {
  if (!Capacitor.isNativePlatform()) {
    return BUILTIN_BUNDLE_VERSION;
  }
  try {
    const currentInfo = await CapacitorUpdater.current();
    return !currentInfo.bundle?.version || currentInfo.bundle.version === 'builtin'
      ? BUILTIN_BUNDLE_VERSION
      : currentInfo.bundle.version;
  } catch {
    return BUILTIN_BUNDLE_VERSION;
  }
}

export async function applyPendingOtaUpdate(bundleId: string): Promise<void> {
  if (!Capacitor.isNativePlatform() || !bundleId) return;
  await CapacitorUpdater.set({ id: bundleId });
  await CapacitorUpdater.reload();
}

export async function checkForOtaUpdate(): Promise<OtaCheckResult> {
  if (!Capacitor.isNativePlatform()) {
    return { status: 'web', activeVersion: BUILTIN_BUNDLE_VERSION };
  }

  const activeVersion = await getActiveOtaVersion();
  try {
    const manifestUrl =
      import.meta.env.VITE_OTA_MANIFEST_URL || DEFAULT_OTA_MANIFEST_URL;

    const res = await fetch(`${manifestUrl}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) {
      return {
        status: 'error',
        activeVersion,
        error: `Manifest HTTP ${res.status}`,
      };
    }

    const manifest = (await res.json()) as OtaManifest;
    if (!manifest?.version || !manifest?.url) {
      return { status: 'up-to-date', activeVersion };
    }

    if (compareSemver(manifest.version, activeVersion) <= 0) {
      return {
        status: 'up-to-date',
        activeVersion,
        latestVersion: manifest.version,
      };
    }

    const bundle = await CapacitorUpdater.download({
      url: manifest.url,
      version: manifest.version,
    });

    // Queue for next restart AND allow caller to prompt user for immediate reload
    await CapacitorUpdater.next({ id: bundle.id });

    return {
      status: 'downloaded',
      activeVersion,
      latestVersion: manifest.version,
      bundleId: bundle.id,
      notes: manifest.notes,
    };
  } catch (err) {
    return {
      status: 'error',
      activeVersion,
      error: err instanceof Error ? err.message : 'Update check failed',
    };
  }
}

/**
 * Initializes offline-capable OTA updates on native Android/iOS builds.
 * Marks the current bundle ready, then checks for a newer zipped dist bundle
 * in the background without blocking offline startup.
 */
export async function initOtaUpdater(
  onUpdateReady?: (info: OtaUpdateReady) => void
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

  const res = await checkForOtaUpdate();
  if (res.status === 'downloaded' && res.latestVersion && res.bundleId) {
    onUpdateReady?.({
      version: res.latestVersion,
      bundleId: res.bundleId,
      notes: res.notes,
    });
  }
}
