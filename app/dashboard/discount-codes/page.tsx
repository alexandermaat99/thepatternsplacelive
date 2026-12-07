import { createClient } from '@/lib/supabase/server';
import { BackButton } from '@/components/back-button';
import { Tag } from 'lucide-react';
import { DiscountCodeManager, type CodeRow } from '@/components/marketplace/discount-code-manager';
import { codeStatus, type DiscountCode } from '@/lib/discount-codes';

export const metadata = { title: 'Discount codes', robots: { index: false } };

export default async function DiscountCodesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: codes, error }, { data: products }, { data: profile }] = await Promise.all([
    supabase
      .from('discount_codes')
      .select('id, seller_id, code, percent_off, product_ids, expires_at, max_uses, active, created_at')
      .eq('seller_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('products')
      .select('id, title, price, is_free, is_active')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase.from('profiles').select('username').eq('id', user.id).single(),
  ]);

  // Completed sales per code (one use = one checkout).
  const rows: CodeRow[] = [];
  const list = (codes ?? []) as DiscountCode[];
  if (list.length > 0) {
    const { data: orders } = await supabase
      .from('orders')
      .select('discount_code_id, discount_amount, stripe_session_id, id')
      .in('discount_code_id', list.map(c => c.id))
      .eq('status', 'completed');
    for (const c of list) {
      const mine = (orders ?? []).filter(o => o.discount_code_id === c.id);
      const uses = new Set(mine.map(o => o.stripe_session_id ?? o.id)).size;
      rows.push({
        ...c,
        uses,
        discountGivenCents: Math.round(mine.reduce((s, o) => s + Number(o.discount_amount || 0), 0) * 100),
        ...codeStatus(c, uses),
      });
    }
  }

  const paidPatterns = (products ?? []).filter(p => !p.is_free && Number(p.price) > 0);

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8">
      <BackButton />
      <div className="mb-6">
        <h1 className="flex items-center gap-2 text-3xl font-bold">
          <Tag className="h-7 w-7" />
          Discount codes
        </h1>
        <p className="mt-1 text-muted-foreground">
          Make codes for your own patterns to share with your followers. The discount comes out of
          your sale, and our fee is worked out on the discounted price.
        </p>
      </div>
      {error ? (
        <p className="rounded-lg border p-4 text-sm text-muted-foreground">
          Discount codes aren&apos;t available yet. Please check back soon.
        </p>
      ) : (
        <DiscountCodeManager
          userId={user.id}
          username={profile?.username ?? null}
          codes={rows}
          patterns={paidPatterns.map(p => ({ id: p.id, title: p.title, isActive: p.is_active }))}
        />
      )}
    </div>
  );
}
