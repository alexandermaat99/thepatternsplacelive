'use client';

import { useSyncExternalStore } from 'react';
import { ExternalLink } from 'lucide-react';
import { browserKind } from '@/lib/browser-kind';
import { cn } from '@/lib/utils';

const subscribe = () => () => {};

/**
 * Shown next to checkout buttons only inside Instagram/Facebook/TikTok's
 * built-in browsers, where payment pages (and Apple Pay) can fail to open.
 */
export function InAppBrowserTip({ className }: { className?: string }) {
  const kind = useSyncExternalStore(
    subscribe,
    () => browserKind(navigator.userAgent),
    () => 'other' as const
  );
  if (!kind.endsWith('-app')) return null;

  const app =
    kind === 'instagram-app' ? 'Instagram' : kind === 'facebook-app' ? 'Facebook' : kind === 'tiktok-app' ? 'TikTok' : 'this app';
  const how =
    kind === 'instagram-app'
      ? 'tap ••• at the top right and choose “Open in external browser”'
      : kind === 'facebook-app'
        ? 'tap ••• at the top right and choose “Open in browser”'
        : 'open this page in Safari or Chrome';

  return (
    <p className={cn('flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground', className)}>
      <ExternalLink className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
      <span>
        Browsing in {app}? If checkout doesn&apos;t open, {how}. Apple Pay and saved cards work best there.
      </span>
    </p>
  );
}
