'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, FileSearch, XCircle } from 'lucide-react';
import { useToast } from '@/contexts/toast-context';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { MultiImageUpload } from '@/components/marketplace/multi-image-upload';
import { COMPANY_INFO } from '@/lib/company-info';
import { MAX_PROOF_IMAGES, type ListingReview } from '@/lib/listing-reviews';

/** Shown only to the listing's designer when an admin has put it in review. */
export function ListingReviewBanner({ review, userId }: { review: ListingReview; userId: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [images, setImages] = useState<string[]>(review.proof_images ?? []);
  const [note, setNote] = useState(review.seller_note ?? '');
  const [editing, setEditing] = useState(review.status === 'awaiting_seller');
  const [busy, setBusy] = useState(false);

  if (review.status === 'removed') {
    return (
      <div className="mb-6 rounded-xl border border-red-300 bg-red-50 p-5 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100">
        <p className="flex items-center gap-2 font-semibold">
          <XCircle className="h-5 w-5" /> This listing was removed after review
        </p>
        <p className="mt-2">Shoppers can&apos;t see it. Anyone who already bought it still has access.</p>
        {review.resolution_note && <p className="mt-2 whitespace-pre-wrap">{review.resolution_note}</p>}
        <p className="mt-2">
          Think we got it wrong? Email{' '}
          <a href={`mailto:${COMPANY_INFO.email.support}`} className="underline underline-offset-4">
            {COMPANY_INFO.email.support}
          </a>{' '}
          and we&apos;ll take another look.
        </p>
      </div>
    );
  }
  if (review.status !== 'awaiting_seller' && review.status !== 'submitted') return null;

  const submit = async () => {
    setBusy(true);
    const res = await fetch('/api/listings/review-proof', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviewId: review.id, images, note }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return showToast(data.error || 'Could not send. Please try again.', 'error');
    showToast("Thanks! We'll take a look soon.", 'success');
    setEditing(false);
    router.refresh();
  };

  return (
    <div className="mb-6 space-y-4 rounded-xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
      <div>
        <p className="flex items-center gap-2 text-base font-semibold">
          <FileSearch className="h-5 w-5" /> This listing is in review
        </p>
        <p className="mt-1">
          It&apos;s hidden from shoppers for now. Anyone who already bought it still has access, and
          your past sales aren&apos;t affected.
        </p>
      </div>
      <p className="whitespace-pre-wrap rounded-lg bg-background/70 p-3 text-foreground">{review.message}</p>

      {review.status === 'submitted' && !editing ? (
        <div className="space-y-2">
          <p className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4" /> Thanks, we got your photos. A person on our team
            will look at them soon, usually within 2 days.
          </p>
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            Add or change photos
          </Button>
        </div>
      ) : (
        <div className="space-y-3 text-foreground">
          <p className="text-sm">
            Please respond by <strong>{new Date(review.respond_by).toLocaleDateString()}</strong>.
            Photos of a sample you&apos;ve made from this pattern work best.
          </p>
          <MultiImageUpload value={images} onChange={setImages} userId={userId} maxImages={MAX_PROOF_IMAGES} />
          <Textarea
            value={note}
            onChange={e => setNote(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Anything you'd like us to know (optional)"
          />
          <Button onClick={submit} disabled={busy || images.length === 0}>
            {busy ? 'Sending…' : 'Send for review'}
          </Button>
        </div>
      )}
    </div>
  );
}
