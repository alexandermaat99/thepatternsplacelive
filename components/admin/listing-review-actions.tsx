'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/contexts/toast-context';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';

/** Admin: approve (optionally with a "Verified sample" badge) or remove a listing in review. */
export function ListingReviewActions({ reviewId, hasProof }: { reviewId: string; hasProof: boolean }) {
  const router = useRouter();
  const { showToast } = useToast();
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

  return (
    <div className="space-y-2">
      <Textarea
        value={note}
        onChange={e => setNote(e.target.value)}
        rows={2}
        placeholder="Optional note to the designer (included in the email)"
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
