'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Key set by "Buy fabric for this pattern" when a fabric is opened from a pattern. */
export const FABRIC_BACK_KEY = 'fabric-back-to-pattern';

/**
 * Back link on a fabric page. If the shopper just came from the pattern, go
 * back in history (the browser restores their exact scroll position);
 * otherwise link to the pattern's fabric section.
 */
export function FabricBackLink({ href, label, patternId }: { href: string; label: string; patternId?: string }) {
  const router = useRouter();
  return (
    <Button asChild variant="ghost" size="sm" className="-ml-2 gap-2 max-w-full">
      <Link
        href={href}
        onClick={e => {
          if (!patternId) return;
          let cameFrom: string | null = null;
          try {
            cameFrom = sessionStorage.getItem(FABRIC_BACK_KEY);
          } catch {}
          if (cameFrom === patternId && window.history.length > 1) {
            e.preventDefault();
            router.back();
          }
        }}
      >
        <ArrowLeft className="h-4 w-4 shrink-0" />
        <span className="truncate">{label}</span>
      </Link>
    </Button>
  );
}
