'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Copy, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/contexts/toast-context';
import { CODE_PATTERN, MAX_PERCENT_OFF, normalizeCode, type CodeStatus, type DiscountCode } from '@/lib/discount-codes';
import { formatCents } from '@/lib/fabric-orders';
import { COMPANY_INFO } from '@/lib/company-info';

export type CodeRow = DiscountCode & {
  uses: number;
  discountGivenCents: number;
  /** Worked out on the server when the page loads. */
  status: CodeStatus;
  expired: boolean;
};

export function DiscountCodeManager({
  userId,
  username,
  codes,
  patterns,
}: {
  userId: string;
  username: string | null;
  codes: CodeRow[];
  patterns: { id: string; title: string; isActive: boolean }[];
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [code, setCode] = useState('');
  const [percent, setPercent] = useState('15');
  const [allPatterns, setAllPatterns] = useState(true);
  const [chosen, setChosen] = useState<string[]>([]);
  const [endsOn, setEndsOn] = useState('');
  const [maxUses, setMaxUses] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const shareLink = (c: string) =>
    username
      ? `${COMPANY_INFO.urls.website}/marketplace/seller/${username}?code=${c}`
      : `${COMPANY_INFO.urls.website}/marketplace?code=${c}`;

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const normalized = normalizeCode(code);
    const pct = Number(percent);
    const uses = maxUses.trim() ? Number(maxUses) : null;
    if (!CODE_PATTERN.test(normalized)) {
      return setError('Use 3–20 letters or numbers (dashes and underscores are OK).');
    }
    if (!Number.isInteger(pct) || pct < 1 || pct > MAX_PERCENT_OFF) {
      return setError(`Choose a whole number from 1 to ${MAX_PERCENT_OFF}% off.`);
    }
    if (!allPatterns && chosen.length === 0) return setError('Pick at least one pattern.');
    if (uses !== null && (!Number.isInteger(uses) || uses < 1)) {
      return setError('Leave the limit blank for unlimited, or enter a whole number.');
    }
    // End of the chosen day, in the designer's own time zone.
    const expires = endsOn ? new Date(`${endsOn}T23:59:59`) : null;
    if (expires && expires.getTime() <= Date.now()) return setError('Pick an end date in the future.');

    setSaving(true);
    const { error: insertError } = await createClient()
      .from('discount_codes')
      .insert({
        seller_id: userId,
        code: normalized,
        percent_off: pct,
        product_ids: allPatterns ? null : chosen,
        expires_at: expires?.toISOString() ?? null,
        max_uses: uses,
      });
    setSaving(false);
    if (insertError) {
      setError(
        insertError.code === '23505'
          ? `You already have a code called ${normalized}.`
          : 'Could not save the code. Please try again.'
      );
      return;
    }
    showToast(`${normalized} is ready to share.`, 'success');
    setCode('');
    setChosen([]);
    setAllPatterns(true);
    setEndsOn('');
    setMaxUses('');
    router.refresh();
  };

  const setActive = async (row: CodeRow, active: boolean) => {
    const { error: e } = await createClient().from('discount_codes').update({ active }).eq('id', row.id);
    if (e) showToast('Could not update the code. Please try again.', 'error');
    else router.refresh();
  };

  const remove = async (row: CodeRow) => {
    if (!window.confirm(`Delete ${row.code}? Shoppers won't be able to use it anymore.`)) return;
    const { error: e } = await createClient().from('discount_codes').delete().eq('id', row.id);
    if (e) showToast('Could not delete the code. Please try again.', 'error');
    else router.refresh();
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Link copied.', 'success');
    } catch {
      showToast(text, 'info');
    }
  };

  const titleOf = (id: string) => patterns.find(p => p.id === id)?.title ?? 'A removed pattern';

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">New code</CardTitle>
        </CardHeader>
        <CardContent>
          {patterns.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Codes work on paid patterns. Once you have one listed, you can make a code for it here.
            </p>
          ) : (
            <form onSubmit={create} className="space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="dc-code">Code</Label>
                  <Input
                    id="dc-code"
                    value={code}
                    onChange={e => setCode(e.target.value.toUpperCase())}
                    placeholder="SPRING20"
                    maxLength={20}
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dc-percent">Percent off</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="dc-percent"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={MAX_PERCENT_OFF}
                      value={percent}
                      onChange={e => setPercent(e.target.value)}
                      className="w-24"
                    />
                    <span className="text-sm text-muted-foreground">%</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-3 text-sm">
                  <Switch checked={allPatterns} onCheckedChange={setAllPatterns} aria-label="All my patterns" />
                  Works on all my patterns
                </label>
                {!allPatterns && (
                  <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border p-2">
                    {patterns.map(p => (
                      <label key={p.id} className="flex items-center gap-2 rounded px-1 py-1 text-sm hover:bg-muted/50">
                        <input
                          type="checkbox"
                          checked={chosen.includes(p.id)}
                          onChange={e =>
                            setChosen(prev => (e.target.checked ? [...prev, p.id] : prev.filter(id => id !== p.id)))
                          }
                        />
                        <span className="truncate">{p.title}</span>
                        {!p.isActive && <span className="text-xs text-muted-foreground">(not live)</span>}
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="dc-ends">Ends on (optional)</Label>
                  <Input id="dc-ends" type="date" value={endsOn} onChange={e => setEndsOn(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dc-max">Use limit (optional)</Label>
                  <Input
                    id="dc-max"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={maxUses}
                    onChange={e => setMaxUses(e.target.value)}
                    placeholder="Unlimited"
                  />
                </div>
              </div>

              {error && <p className="text-sm text-rose-500">{error}</p>}
              <p className="text-xs text-muted-foreground">
                Patterns never go below $1.00 with a code. Codes can&apos;t be combined with each other.
              </p>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Create code'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Your codes</h2>
        {codes.length === 0 ? (
          <p className="text-sm text-muted-foreground">No codes yet.</p>
        ) : (
          codes.map(row => {
            const { status, expired } = row;
            return (
              <Card key={row.id}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-muted px-2 py-1 font-mono text-sm font-semibold">{row.code}</span>
                      <span className="text-sm font-medium">{row.percent_off}% off</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          status === 'Live'
                            ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {status}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Switch
                          checked={row.active}
                          onCheckedChange={v => setActive(row, v)}
                          aria-label={`${row.code} on or off`}
                        />
                        On
                      </label>
                      <Button variant="ghost" size="sm" onClick={() => remove(row)} aria-label={`Delete ${row.code}`}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="grid gap-1 text-sm text-muted-foreground sm:grid-cols-2">
                    <span>
                      Works on:{' '}
                      {row.product_ids?.length ? row.product_ids.map(titleOf).join(', ') : 'all your patterns'}
                    </span>
                    <span>
                      Used {row.uses} {row.uses === 1 ? 'time' : 'times'}
                      {row.max_uses !== null ? ` of ${row.max_uses}` : ''}
                      {row.discountGivenCents > 0 ? ` · ${formatCents(row.discountGivenCents)} off given` : ''}
                    </span>
                    <span>
                      {row.expires_at
                        ? `${expired ? 'Ended' : 'Ends'} ${new Date(row.expires_at).toLocaleDateString()}`
                        : 'No end date'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copy(shareLink(row.code))}
                    className="flex items-center gap-1.5 text-sm text-primary hover:underline"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy share link (code applies automatically)
                  </button>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
