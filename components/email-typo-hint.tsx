'use client';

import { suggestEmailFix } from '@/lib/email-typos';

/** "Did you mean jane@gmail.com?" under an email field; tap to use it. */
export function EmailTypoHint({ email, onFix }: { email: string; onFix: (fixed: string) => void }) {
  const fix = suggestEmailFix(email);
  if (!fix) return null;
  return (
    <p className="text-sm text-muted-foreground" aria-live="polite">
      Did you mean{' '}
      <button
        type="button"
        onClick={() => onFix(fix)}
        className="font-medium text-foreground underline underline-offset-4"
      >
        {fix}
      </button>
      ?
    </p>
  );
}
