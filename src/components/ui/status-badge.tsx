import * as React from 'react';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

/**
 * One vocabulary for domain states so screens stop reaching for
 * emerald/amber/red Tailwind palette colours (DESIGN.md §2 tokens only).
 */
export type StatusTone = 'success' | 'warning' | 'error' | 'info' | 'neutral';

const TONE_TO_VARIANT: Record<StatusTone, NonNullable<BadgeProps['variant']>> = {
  success: 'success',
  warning: 'warning',
  error: 'destructive',
  info: 'upi',
  neutral: 'outline',
};

const DEFAULT_LABELS: Record<string, { label: string; tone: StatusTone }> = {
  paid: { label: 'Paid', tone: 'success' },
  partial: { label: 'Partial', tone: 'warning' },
  pending: { label: 'Pending', tone: 'warning' },
  unpaid: { label: 'Unpaid', tone: 'error' },
  overdue: { label: 'Overdue', tone: 'error' },
  verified: { label: 'Verified', tone: 'success' },
  pending_verification: { label: 'Awaiting verification', tone: 'info' },
  rejected: { label: 'Rejected', tone: 'error' },
  approved: { label: 'Approved', tone: 'success' },
  admitted: { label: 'Admitted', tone: 'success' },
  active: { label: 'Active', tone: 'success' },
  inactive: { label: 'Inactive', tone: 'neutral' },
};

type StatusBadgeProps = Omit<BadgeProps, 'variant' | 'children'> & {
  status: string;
  label?: React.ReactNode;
  tone?: StatusTone;
  size?: 'label' | 'meta';
};

export function StatusBadge({ status, label, tone, size = 'label', className, ...props }: StatusBadgeProps) {
  const preset = DEFAULT_LABELS[status.toLowerCase()];
  const resolvedTone = tone ?? preset?.tone ?? 'neutral';

  return (
    <Badge
      variant={TONE_TO_VARIANT[resolvedTone]}
      className={cn(
        size === 'label' ? 'text-label uppercase tracking-wider' : 'text-meta',
        className,
      )}
      {...props}
    >
      {label ?? preset?.label ?? status}
    </Badge>
  );
}

export default StatusBadge;
