import { Capacitor } from '@capacitor/core';
import type { NavigateFunction } from 'react-router-dom';

export type PortalMode = 'student' | 'admin' | 'public';

export const PUBLIC_SITE_URL = 'https://visionaedu.dpdns.org';

/**
 * Detects whether the web app is being accessed via a dedicated portal subdomain
 * (e.g. students.visionaedu.dpdns.org or admin.visionaedu.dpdns.org).
 */
export function getPortalMode(
  hostname: string = typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : ''
): PortalMode {
  if (Capacitor.isNativePlatform()) {
    return 'public';
  }
  if (hostname.startsWith('students.') || hostname.startsWith('student.')) {
    return 'student';
  }
  if (hostname.startsWith('admin.') || hostname.startsWith('staff.')) {
    return 'admin';
  }
  return 'public';
}

/**
 * Navigates back to the main academy landing page (switching to the root public domain
 * when currently on a dedicated student/admin subdomain).
 */
export function navigateToPublicHome(navigate: NavigateFunction): void {
  if (!Capacitor.isNativePlatform() && getPortalMode() !== 'public') {
    window.location.href = PUBLIC_SITE_URL;
    return;
  }
  navigate('/');
}
