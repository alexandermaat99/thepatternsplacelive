'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export function UnsubscribeConfirm({ email, token }: { email: string; token: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');

  const confirm = async () => {
    setState('busy');
    const res = await fetch('/api/email/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ e: email, t: token }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) setState('done');
    else {
      setError(data.error || 'Something went wrong.');
      setState('error');
    }
  };

  return (
    <Card>
      <CardContent className="space-y-4 p-6">
        {state === 'done' ? (
          <>
            <h1 className="text-xl font-semibold">You’re unsubscribed</h1>
            <p className="text-sm text-muted-foreground">
              We won’t send review or update emails to {email}. You’ll still get receipts and your files when you buy.
            </p>
            <Link href="/" className="text-sm underline">
              Back to The Pattern&apos;s Place
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold">Stop review and update emails?</h1>
            <p className="text-sm text-muted-foreground">
              For {email || 'this address'}. You’ll still get receipts and your files when you buy.
            </p>
            {state === 'error' && <p className="text-sm text-red-600">{error}</p>}
            <Button onClick={confirm} disabled={state === 'busy' || !email || !token}>
              {state === 'busy' ? 'Saving…' : 'Unsubscribe'}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
