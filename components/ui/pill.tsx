import { cn } from '@/lib/utils';

/**
 * The one tag/badge style for the site (see docs/STYLE_GUIDE.md):
 * rounded-full, flat, no tilt, no dashed "stitching".
 */
const VARIANTS = {
  brand: 'bg-brand-soft text-brand-deep border border-brand-line',
  soft: 'bg-brand-soft text-brand-ink border border-brand-line',
  neutral: 'bg-muted text-muted-foreground',
  success: 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-800',
  founding: 'bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-700',
} as const;

export function Pill({
  variant = 'brand',
  size = 'sm',
  className,
  children,
}: {
  variant?: keyof typeof VARIANTS;
  size?: 'sm' | 'md';
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-medium',
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm',
        VARIANTS[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
