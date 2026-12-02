'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/contexts/toast-context';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';

/**
 * Admin: approve (optionally with a "Verified sample" badge) or remove a
 * listing in review. While waiting for the designer the decision controls
 * stay tucked away (they're only needed once proof arrives or the deadline
 * passes), so it's clear nothing more is sent until you decide.
 */
export function ListingReviewActions({
  reviewId,
  hasProof,
  waiting,
  overdue,
}: {
  reviewId: string;
  hasProof: boolean;
  /** Still waiting for the designer to send proof. */
  waiting: boolean;
  /** The designer's deadline has passed. */
  overdue: boolean;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [deciding, setDeciding] = useState(!waiting || overdue);
  const [verified, setVerified] = useState(hasProof);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const act = async (action: 'approve' | 'remove') => {
    if (action === 'remove' && !confirm('Remove this listing? The designer will be emailed.')) return;
    setBusy(true);
    const res = await fetch(`/api/admin/listing-reviews/${reviewId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, verified: action === 'approve' && verified, note }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return showToast(data.error || 'Could not save', 'error');
    showToast(action === 'approve' ? 'Approved. The listing is back up.' : 'Listing removed', 'success');
    router.refresh();
  };

  if (!deciding) {
    return (
      <p className="text-sm text-muted-foreground">
        Waiting for the designer to send proof. Nothing else is sent to them until you decide.{' '}
        <button type="button" onClick={() => setDeciding(true)} className="underline underline-offset-4 hover:text-foreground">
          Decide without waiting
        </button>
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {overdue && (
        <p className="text-sm text-muted-foreground">
          The designer didn&apos;t respond by the deadline. Approve or remove it when you&apos;re ready.
        </p>
      )}
      <Textarea
        value={note}
        onChange={e => setNote(e.target.value)}
        rows={2}
        placeholder="Optional note, sent only when you approve or remove"
      />
      <div className="flex flex-wrap items-center gap-3">
        {hasProof && (
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={verified} onCheckedChange={v => setVerified(v === true)} />
            Add &quot;Verified sample&quot; badge
          </label>
        )}
        <Button size="sm" onClick={() => act('approve')} disabled={busy}>
          Approve and put back up
        </Button>
        <Button size="sm" variant="destructive" onClick={() => act('remove')} disabled={busy}>
          Remove listing
        </Button>
      </div>
    </div>
  );
}
