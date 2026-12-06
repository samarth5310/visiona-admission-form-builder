import React from 'react';
import { cn } from '@/lib/utils';

interface BrandLoaderProps {
  /** Render centered across the full viewport (`min-h-[100svh]`). */
  fullScreen?: boolean;
  /** Optional status caption displayed beneath the logo ring. */
  label?: string;
  /** Visual scale of the logo + orbital spinner. */
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: {
    ring: 'h-14 w-14',
    logo: 'h-10 w-10',
  },
  md: {
    ring: 'h-16 w-16',
    logo: 'h-12 w-12',
  },
  lg: {
    ring: 'h-20 w-20',
    logo: 'h-14 w-14',
  },
} as const;

/**
 * Visiona-branded loading indicator displaying the transparent circular emblem
 * centered inside a smooth orbital progress ring.
 */
export const BrandLoader: React.FC<BrandLoaderProps> = ({
  fullScreen = false,
  label,
  size = fullScreen ? 'lg' : 'sm',
  className,
}) => {
  const dims = SIZE_MAP[size];

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label || 'Loading'}
      className={cn(
        'flex flex-col items-center justify-center gap-3 text-on-surface',
        fullScreen ? 'min-h-[100svh] w-full bg-surface p-6' : 'py-8',
        className
      )}
    >
      <div className={cn('relative flex items-center justify-center', dims.ring)}>
        <div
          className="absolute inset-0 rounded-full border-2 border-primary/20 border-t-primary animate-spin"
          aria-hidden="true"
        />
        <img
          src="/logo.png"
          alt="Visiona Education Academy"
          className={cn('object-contain select-none', dims.logo)}
        />
      </div>
      {label && (
        <p className="text-sm font-medium text-on-surface-variant text-center">
          {label}
        </p>
      )}
    </div>
  );
};

export default BrandLoader;
