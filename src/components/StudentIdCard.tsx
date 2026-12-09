import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

export type IdCardStudent = {
  id: string;
  admission_number: string;
  full_name: string;
  class: string;
  date_of_birth: string;
  gender: string;
  contact_number: string;
  second_contact_number?: string;
  father_name: string;
  residency_type?: 'residential' | 'non_residential' | null;
  student_photo?: string;
};

export type IdCardVariant = 'grid' | 'full';

export const RESIDENCY_LABELS = {
  residential: 'Hosteller',
  non_residential: 'Day Scholar',
} as const;

export function residencyLabel(value?: 'residential' | 'non_residential' | null): string {
  return value === 'residential' ? RESIDENCY_LABELS.residential : RESIDENCY_LABELS.non_residential;
}

const CARD_BASE =
  'relative overflow-hidden rounded-[16px] border border-outline-variant bg-surface-container-lowest text-on-surface shadow-tactile';

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function formatDob(value: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Botanical Academy student identity card. `grid` is the compact tile used in
 * the directory; `full` is the same card at readable size for previews.
 */
export function StudentIdCard({
  student,
  variant = 'grid',
  className,
}: {
  student: IdCardStudent;
  variant?: IdCardVariant;
  className?: string;
}) {
  const isFull = variant === 'full';
  const isResidential = student.residency_type === 'residential';

  return (
    <div className={cn(CARD_BASE, className)}>
      {/* Header band: academy + admission number */}
      <div className="flex items-center justify-between gap-2 bg-primary px-4 py-2 text-primary-foreground">
        <div className="flex items-center gap-2 min-w-0">
          <img src="/logo.png" alt="" aria-hidden="true" className="h-5 w-5 shrink-0 rounded-full bg-primary-foreground/10" />
          <span className="text-label font-bold uppercase tracking-[0.12em] truncate">
            Visiona · Student ID
          </span>
        </div>
        <span className="font-numeric text-meta font-semibold text-on-primary-container/90 shrink-0">
          {student.admission_number || '—'}
        </span>
      </div>

      {/* Identity */}
      <div className={cn('flex items-start gap-3 px-4 pt-3', isFull ? 'pb-4' : 'pb-2')}>
        <Avatar
          className={cn(
            'shrink-0 border-2 border-primary/25',
            isFull ? 'h-20 w-20' : 'h-12 w-12',
          )}
        >
          <AvatarImage src={student.student_photo} alt={student.full_name} className="object-cover" />
          <AvatarFallback className="bg-primary-container/15 font-numeric text-primary font-bold text-sm">
            {getInitials(student.full_name)}
          </AvatarFallback>
        </Avatar>

        <div className="min-w-0 flex-1">
          <h3
            className={cn('font-headline font-bold leading-tight text-on-surface truncate', isFull ? 'text-xl' : 'text-sm')}
            title={student.full_name}
          >
            {student.full_name}
          </h3>
          <p className="mt-0.5 text-meta text-on-surface-variant">
            Standard {student.class || '—'}
            <span aria-hidden="true"> · </span>
            {student.gender || '—'}
          </p>
          <span
            className={cn(
              'mt-1.5 inline-flex items-center rounded-full px-2 py-0.5 text-label font-bold uppercase tracking-wider',
              isResidential
                ? 'bg-tertiary-container/15 text-tertiary'
                : 'bg-surface-container-high text-on-surface-variant',
            )}
          >
            {residencyLabel(student.residency_type)}
          </span>
        </div>
      </div>

      {/* Facts */}
      <dl
        className={cn(
          'grid grid-cols-2 gap-x-3 gap-y-1.5 px-4 pb-3 text-meta',
          isFull && 'gap-y-2.5 pb-4',
        )}
      >
        <div className="min-w-0">
          <dt className="text-label uppercase tracking-wider text-on-surface-variant">DOB</dt>
          <dd className="font-numeric truncate text-on-surface">{formatDob(student.date_of_birth)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-label uppercase tracking-wider text-on-surface-variant">Mobile</dt>
          <dd className="font-numeric truncate text-on-surface">{student.contact_number || '—'}</dd>
        </div>
        {isFull && (
          <>
            <div className="min-w-0">
              <dt className="text-label uppercase tracking-wider text-on-surface-variant">Father</dt>
              <dd className="truncate text-on-surface">{student.father_name || '—'}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-label uppercase tracking-wider text-on-surface-variant">Alt mobile</dt>
              <dd className="font-numeric truncate text-on-surface">{student.second_contact_number || '—'}</dd>
            </div>
          </>
        )}
      </dl>

      {/* Perforated footer strip, like a real punched card */}
      <div className="border-t border-dashed border-outline-variant bg-surface-container-low px-4 py-1.5">
        <p className="text-label uppercase tracking-[0.14em] text-on-surface-variant">
          Carry to campus &amp; test halls
        </p>
      </div>
    </div>
  );
}

export default StudentIdCard;
