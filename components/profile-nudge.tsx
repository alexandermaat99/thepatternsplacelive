'use client';

import { useState, useSyncExternalStore } from 'react';
import { UserCircle2, X } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';

const DISMISS_KEY = 'profile-nudge-dismissed-until';
const DISMISS_DAYS = 30;

const subscribeNoop = () => () => {};
function readSnoozed(): boolean {
  try {
    return Date.now() < Number(localStorage.getItem(DISMISS_KEY) || 0);
  } catch {
    return false;
  }
}

/**
 * Small, dismissible reminder on the dashboard to add a profile photo and bio.
 * Hides itself once both are set, or for 30 days after "Not now".
 */
export function ProfileNudge({
  initialHasPhoto,
  initialHasBio,
  isSeller,
}: {
  initialHasPhoto: boolean;
  initialHasBio: boolean;
  isSeller: boolean;
}) {
  const { profile } = useAuth();
  const [dismissed, setDismissed] = useState(false);
  // Was "Not now" clicked recently? Read from the browser (hidden during server render).
  const snoozed = useSyncExternalStore(subscribeNoop, readSnoozed, () => true);
  const visible = !dismissed && !snoozed;

  // Live values once the profile is edited further down the page.
  const hasPhoto = profile ? !!profile.avatar_url : initialHasPhoto;
  const hasBio = profile ? !!profile.bio?.trim() : initialHasBio;
  if (!visible || (hasPhoto && hasBio)) return null;

  const missing = !hasPhoto && !hasBio ? 'a profile photo and a short bio' : !hasPhoto ? 'a profile photo' : 'a short bio';
  const why = isSeller
    ? 'Shoppers are more likely to buy from a shop with a face and a story.'
    : 'It helps designers and other sewists know who you are.';

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now() + DISMISS_DAYS * 24 * 60 * 60 * 1000));
    } catch {}
    setDismissed(true);
  };

  return (
    <div className="mb-6 flex items-start gap-3 rounded-lg border bg-muted/40 px-4 py-3 text-sm">
      <UserCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
      <p className="flex-1 text-muted-foreground">
        <span className="font-medium text-foreground">Add {missing}.</span> {why}{' '}
        <a href="#profile" className="font-medium text-foreground underline underline-offset-4">
          Add now
        </a>
      </p>
      <button
        type="button"
        onClick={dismiss}
        className="shrink-0 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
        aria-label="Not now"
        title="Not now"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
