'use client';

import { BadgeCheck, Scissors } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { normalizeCraft } from '@/lib/yarn-requirements';

const MADE: Record<'sewing' | 'knitting' | 'crochet', { verb: string; label: string }> = {
  sewing: { verb: 'sewn', label: 'Sewn sample' },
  knitting: { verb: 'knitted', label: 'Knitted sample' },
  crochet: { verb: 'crocheted', label: 'Crocheted sample' },
};

/** Seller-side checkbox: "my photos show a garment sewn from this pattern". */
export function SewnSampleInput({
  checked,
  onChange,
  craft,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  craft?: string | null;
}) {
  const made = MADE[normalizeCraft(craft)];
  return (
    <label className="flex items-start gap-3 rounded-lg border p-3 cursor-pointer">
      <Checkbox checked={checked} onCheckedChange={v => onChange(v === true)} className="mt-0.5" />
      <span className="text-sm">
        <span className="font-medium">My photos include a piece {made.verb} from this pattern</span>
        <span className="block text-muted-foreground">
          By you or a pattern tester. Shoppers see a &quot;{made.label}&quot; badge, which helps them
          trust the pattern works.
        </span>
      </span>
    </label>
  );
}

/** Shopper-side badge. */
export function SewnSampleBadge({
  className,
  craft,
}: {
  className?: string;
  craft?: string | null;
}) {
  const made = MADE[normalizeCraft(craft)];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:ring-emerald-800',
        className
      )}
      title={`The designer's photos include a piece ${made.verb} from this pattern`}
    >
      <Scissors className="h-3 w-3" /> {made.label}
    </span>
  );
}

/** Shopper-side badge for a sample a person on our team has checked (set by admins after a review). */
export function VerifiedSampleBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-medium text-white dark:bg-emerald-500',
        className
      )}
      title="A person on our team checked photos of a real sample made from this pattern"
    >
      <BadgeCheck className="h-3 w-3" /> Verified sample
    </span>
  );
}
