'use client';

import { useState } from 'react';
import { Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/contexts/toast-context';

/**
 * Shown after a designer saves new pattern files: offer to email everyone who
 * bought it that there's an updated version.
 */
export function UpdateNoticeStep({
  productId,
  buyers,
  onDone,
}: {
  productId: string;
  buyers: number;
  onDone: () => void;
}) {
  const { showToast } = useToast();
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);

  const send = async () => {
    setSending(true);
    try {
      const res = await fetch('/api/listings/update-notice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, note }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send the update.');
      showToast(
        data.waiting
          ? 'Saved. Your buyers will get the email when this listing is live again.'
          : `Sent to ${data.sent} ${data.sent === 1 ? 'buyer' : 'buyers'}.`,
        'success'
      );
      onDone();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not send the update.', 'error');
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <Mail className="mt-0.5 h-5 w-5 flex-shrink-0 text-brand-ink" aria-hidden="true" />
        <div>
          <h3 className="font-semibold">Let your {buyers} {buyers === 1 ? 'buyer' : 'buyers'} know there’s an updated version?</h3>
          <p className="text-sm text-muted-foreground">
            They always get the newest files from My Purchases. This sends them a short email saying it changed.
          </p>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="update-note">What changed? (optional)</Label>
        <Textarea
          id="update-note"
          value={note}
          onChange={e => setNote(e.target.value.slice(0, 500))}
          placeholder="e.g. Fixed the sizing chart on page 4 and added a US Letter layout."
          rows={3}
          disabled={sending}
        />
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onDone} disabled={sending}>
          Not now
        </Button>
        <Button onClick={send} disabled={sending}>
          {sending ? 'Sending…' : `Email my ${buyers === 1 ? 'buyer' : 'buyers'}`}
        </Button>
      </div>
    </div>
  );
}
