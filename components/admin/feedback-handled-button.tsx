'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, RotateCcw } from 'lucide-react';
import { useToast } from '@/contexts/toast-context';
import { Button } from '@/components/ui/button';

export function FeedbackHandledButton({ id, handled }: { id: string; handled: boolean }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant={handled ? 'ghost' : 'outline'}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const res = await fetch(`/api/admin/feedback/${id}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ handled: !handled }),
        });
        const data = await res.json().catch(() => ({}));
        setBusy(false);
        if (!res.ok) return showToast(data.error || 'Could not save', 'error');
        router.refresh();
      }}
    >
      {handled ? (
        <>
          <RotateCcw className="h-4 w-4 mr-1.5" /> Mark as new
        </>
      ) : (
        <>
          <Check className="h-4 w-4 mr-1.5" /> Mark handled
        </>
      )}
    </Button>
  );
}
