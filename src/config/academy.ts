/**
 * Canonical Academy branding, contact details, and academic calendar helpers.
 * Keeps PDF previews, fee receipts, WhatsApp messages, and dashboards consistent.
 */
export const ACADEMY_CONFIG = {
  name: 'Visiona Education Academy',
  shortName: 'Visiona',
  tagline: 'Coaching Centre for 3rd–5th Standard Competitive Exams',
  exams: 'Navodaya | Sainik | Morarji | Kittur | RMS | Alvas',
  addressShort: '21st Cross, Vidyagiri, Bagalkot',
  addressFull: '21st Cross, Vidyagiri, Bagalkot, Karnataka',
  primaryPhone: '+91 73494 20496',
  phonesDisplay: '7349420496, 8722189292',
  email: 'visionaedu16@gmail.com',
} as const;

/**
 * Returns the active Indian academic year (April–March cycle).
 * E.g. Dec 2026 -> "2026-2027" (full) or "2026–27" (short).
 */
export const getAcademicYear = (short = false, referenceDate: Date = new Date()): string => {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth(); // 0 = Jan, 3 = Apr
  const startYear = month >= 3 ? year : year - 1;
  const endYear = startYear + 1;

  if (short) {
    return `${startYear}–${String(endYear).slice(-2)}`;
  }
  return `${startYear}-${endYear}`;
};
