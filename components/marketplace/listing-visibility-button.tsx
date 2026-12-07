'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/contexts/toast-context';
import { cn } from '@/lib/utils';

/** Publish or hide your own listing in one tap. */
export function ListingVisibilityButton({
  productId,
  active,
  className,
  size = 'sm',
}: {
  productId: string;
  active: boolean;
  className?: string;
  size?: 'sm' | 'default';
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/listings/visibility', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, active: !active }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Something went wrong. Please try again.', 'error');
        return;
      }
      showToast(
        active
          ? 'Hidden. Only you can see this listing now.'
          : data.pointsAwarded
            ? 'Published! You earned pattern points for listing.'
            : 'Published! Shoppers can see it now.',
        'success'
      );
      router.refresh();
    } catch {
      showToast('Something went wrong. Please try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      type="button"
      variant={active ? 'outline' : 'default'}
      size={size}
      onClick={toggle}
      disabled={busy}
      className={cn('gap-1.5', className)}
    >
      {busy ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : active ? (
        <EyeOff className="h-4 w-4" />
      ) : (
        <Eye className="h-4 w-4" />
      )}
      {active ? 'Hide' : 'Publish'}
    </Button>
  );
}
