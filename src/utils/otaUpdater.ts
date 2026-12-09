import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

// Keep in sync with ota/latest.json when releasing new OTA bundles
export const BUILTIN_BUNDLE_VERSION = '1.0.7';

const MANIFEST_URLS = [
  import.meta.env.VITE_OTA_MANIFEST_URL,
  'https://cdn.jsdelivr.net/gh/samarth5310/visiona-admission-form-builder@main/ota/latest.json',
  'https://raw.githubusercontent.com/samarth5310/visiona-admission-form-builder/main/ota/latest.json',
].filter(Boolean) as string[];

const FALLBACK_ZIP_URLS = [
  'https://cdn.jsdelivr.net/gh/samarth5310/visiona-admission-form-builder@main/ota/dist.zip',
  'https://raw.githubusercontent.com/samarth5310/visiona-admission-form-builder/main/ota/dist.zip',
];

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
    // When running the built-in APK bundle, bundle.id is 'builtin'
    if (!currentInfo.bundle?.id || currentInfo.bundle.id === 'builtin') {
      return BUILTIN_BUNDLE_VERSION;
    }
    return currentInfo.bundle.version || BUILTIN_BUNDLE_VERSION;
  } catch {
    return BUILTIN_BUNDLE_VERSION;
  }
}

export async function applyPendingOtaUpdate(bundleId: string): Promise<void> {
  if (!Capacitor.isNativePlatform() || !bundleId) return;
  await CapacitorUpdater.set({ id: bundleId });
  await CapacitorUpdater.reload();
}

async function fetchManifest(): Promise<OtaManifest | null> {
  for (const baseUrl of MANIFEST_URLS) {
    try {
      const res = await fetch(`${baseUrl}?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as OtaManifest;
        if (data?.version && data?.url) {
          return data;
        }
      }
    } catch {
      // Try next mirror
    }
  }
  return null;
}

export async function checkForOtaUpdate(): Promise<OtaCheckResult> {
  if (!Capacitor.isNativePlatform()) {
    return { status: 'web', activeVersion: BUILTIN_BUNDLE_VERSION };
  }

  const activeVersion = await getActiveOtaVersion();
  try {
    const manifest = await fetchManifest();
    if (!manifest) {
      return {
        status: 'error',
        activeVersion,
        error: 'Could not reach update server.',
      };
    }

    if (compareSemver(manifest.version, activeVersion) <= 0) {
      return {
        status: 'up-to-date',
        activeVersion,
        latestVersion: manifest.version,
      };
    }

    const candidateUrls = Array.from(new Set([manifest.url, ...FALLBACK_ZIP_URLS]));
    let bundle = null;
    let lastError = 'Download failed';

    for (const url of candidateUrls) {
      try {
        bundle = await CapacitorUpdater.download({
          url,
          version: manifest.version,
        });
        if (bundle?.id) break;
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      }
    }

    if (!bundle?.id) {
      return {
        status: 'error',
        activeVersion,
        error: lastError,
      };
    }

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
