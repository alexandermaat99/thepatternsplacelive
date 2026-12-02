'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileSearch } from 'lucide-react';
import { useToast } from '@/contexts/toast-context';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { REVIEW_RESPONSE_DAYS, REVIEW_TEMPLATES } from '@/lib/listing-reviews';

/**
 * Admin: put a listing in review. It's hidden from shoppers and the designer
 * is emailed this message and asked to upload proof.
 */
export function RequestReviewForm({
  productId,
  defaultReason,
}: {
  productId: string;
  defaultReason?: string;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const initial = REVIEW_TEMPLATES.find(t => t.reason === defaultReason) ?? REVIEW_TEMPLATES[0];
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>(initial.reason);
  const [message, setMessage] = useState<string>(initial.message);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    const res = await fetch('/api/admin/listing-reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId, reason, message }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return showToast(data.error || 'Could not start the review', 'error');
    showToast('Listing is in review. The designer has been emailed.', 'success');
    setOpen(false);
    router.refresh();
  };

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <FileSearch className="h-4 w-4 mr-1.5" />
        Ask designer for proof
      </Button>
      <Dialog open={open} onOpenChange={next => !busy && setOpen(next)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Ask the designer for proof</DialogTitle>
            <DialogDescription>
              The listing is hidden from shoppers while it&apos;s in review. The designer is emailed
              the message below and can upload photos from their listing page. They have{' '}
              {REVIEW_RESPONSE_DAYS} days to respond. Past buyers keep access.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {REVIEW_TEMPLATES.map(t => (
                <button
                  key={t.reason}
                  type="button"
                  onClick={() => {
                    setReason(t.reason);
                    setMessage(t.message);
                  }}
                  className={`rounded-full border px-2.5 py-1 text-xs hover:bg-muted ${reason === t.reason ? 'border-primary bg-muted' : ''}`}
                >
                  {t.reason}
                </button>
              ))}
            </div>
            <Textarea
              value={message}
              onChange={e => setMessage(e.target.value)}
              rows={7}
              aria-label="Message to the designer"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={busy || !message.trim()}>
              {busy ? 'Sending…' : 'Put in review and email designer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
