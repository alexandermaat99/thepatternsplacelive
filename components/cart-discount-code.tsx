'use client';

import { useEffect, useRef, useState } from 'react';
import { Tag, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getSavedDiscountCode, saveDiscountCode } from '@/lib/discount-code-store';

export interface CartDiscount {
  code: string;
  totalCents: number;
  discounts: { productId: string; percentOff: number; discountCents: number }[];
}

/**
 * "Have a discount code?" in the cart. Codes come from designers and only
 * take money off that designer's patterns. A remembered code (e.g. from a
 * designer's share link) is checked automatically.
 */
export function CartDiscountCode({
  productIds,
  onChange,
}: {
  productIds: string[];
  onChange: (discount: CartDiscount | null) => void;
}) {
  const [input, setInput] = useState('');
  const [applied, setApplied] = useState<CartDiscount | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const idsKey = [...productIds].sort().join(',');

  const check = async (code: string, quiet = false) => {
    if (!code.trim() || productIds.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/discount-codes/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, productIds }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setApplied(null);
        onChangeRef.current(null);
        if (!quiet) setError(data.error || "That code doesn't apply.");
        if (quiet) setInput(code); // show it so they know it was tried
        return;
      }
      const discount: CartDiscount = { code: data.code, totalCents: data.totalCents, discounts: data.discounts };
      setApplied(discount);
      onChangeRef.current(discount);
      saveDiscountCode(data.code);
      setInput('');
    } catch {
      if (!quiet) setError('Could not check that code. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  // Re-check when the cart changes (and on first load, for a remembered code).
  useEffect(() => {
    const code = applied?.code || getSavedDiscountCode();
    if (!code) return;
    if (productIds.length === 0) {
      setApplied(null);
      onChangeRef.current(null);
      return;
    }
    void check(code, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey]);

  const remove = () => {
    setApplied(null);
    onChangeRef.current(null);
    saveDiscountCode('');
    setError(null);
  };

  if (productIds.length === 0) return null;

  if (applied) {
    const count = applied.discounts.length;
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm dark:border-green-900 dark:bg-green-950/30">
        <span className="flex items-center gap-2 text-green-800 dark:text-green-300">
          <Tag className="h-4 w-4" />
          <span>
            <strong>{applied.code}</strong> applied to {count} {count === 1 ? 'pattern' : 'patterns'}
          </span>
        </span>
        <button type="button" onClick={remove} className="text-muted-foreground hover:text-foreground" aria-label="Remove code">
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  if (!open && !input && !error) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        <Tag className="h-4 w-4" /> Have a discount code?
      </button>
    );
  }

  return (
    <form
      className="space-y-1.5"
      onSubmit={e => {
        e.preventDefault();
        void check(input);
      }}
    >
      <div className="flex gap-2">
        <Input
          value={input}
          onChange={e => setInput(e.target.value.toUpperCase())}
          placeholder="Discount code"
          aria-label="Discount code"
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={24}
        />
        <Button type="submit" variant="outline" disabled={busy || !input.trim()}>
          {busy ? 'Checking…' : 'Apply'}
        </Button>
      </div>
      {error && <p className="text-xs text-rose-500">{error}</p>}
    </form>
  );
}
