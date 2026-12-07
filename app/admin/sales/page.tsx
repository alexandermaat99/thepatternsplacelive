import Link from 'next/link';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { formatCents } from '@/lib/fabric-orders';
import { getStripe } from '@/lib/stripe';
import { BROWSER_LABELS, type BrowserKind } from '@/lib/browser-kind';

export const metadata = { title: 'Sales', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const RANGES = [
  { key: '7', label: '7 days', days: 7 },
  { key: '30', label: '30 days', days: 30 },
  { key: '90', label: '90 days', days: 90 },
  { key: 'all', label: 'All time', days: null },
] as const;

type Order = {
  id: string;
  created_at: string;
  amount: number;
  platform_fee: number | null;
  net_amount: number | null;
  discount_amount?: number | null;
  product_id: string;
  seller_id: string;
  buyer_id: string | null;
};

type Seller = {
  id: string;
  username: string | null;
  full_name: string | null;
  founding_designer: boolean | null;
};

const cents = (n: number | null | undefined) => Math.round(Number(n || 0) * 100);

/** Start of the date range (null = all time). */
function sinceIso(days: number | null): string | null {
  return days ? new Date(Date.now() - days * 864e5).toISOString() : null;
}

/** Supabase returns at most 1,000 rows per request; page through the rest. */
async function fetchAll<T>(
  query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await query(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

/**
 * Admin: pattern sales by designer, with page views, so you can see who's
 * selling and whose listings are getting attention. Fabric is separate
 * (Fabric orders).
 */
export default async function AdminSalesPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const { range: rangeParam } = await searchParams;
  const range = RANGES.find(r => r.key === rangeParam) ?? RANGES[1];
  const since = sinceIso(range.days);
  const service = createServiceRoleClient();

  const orders = await fetchAll<Order>((from, to) => {
    let q = service
      .from('orders')
      .select('id, created_at, amount, platform_fee, net_amount, discount_amount, product_id, seller_id, buyer_id')
      .eq('status', 'completed')
      .order('created_at', { ascending: false })
      .range(from, to);
    if (since) q = q.gte('created_at', since);
    return q;
  });

  // Checkouts started but not paid (closed or abandoned at Stripe).
  const unfinished = await fetchAll<{
    seller_id: string;
    stripe_session_id: string | null;
    id: string;
    created_at: string;
    product_id: string;
    buyer_id: string | null;
  }>((from, to) => {
    let q = service
      .from('orders')
      .select('id, seller_id, stripe_session_id, created_at, product_id, buyer_id')
      .eq('status', 'expired')
      .order('created_at', { ascending: false })
      .range(from, to);
    if (since) q = q.gte('created_at', since);
    return q;
  });

  const views = await fetchAll<{ product_id: string }>((from, to) => {
    let q = service.from('product_views').select('product_id').range(from, to);
    if (since) q = q.gte('created_at', since);
    return q;
  }).catch(() => [] as { product_id: string }[]);

  // Every designer with a listing, so designers with no sales still show up.
  const products = await fetchAll<{ id: string; title: string; user_id: string; is_active: boolean }>(
    (from, to) => service.from('products').select('id, title, user_id, is_active').range(from, to)
  );
  const productById = new Map(products.map(p => [p.id, p]));
  const sellerIds = [...new Set(products.map(p => p.user_id))];
  const { data: sellerRows } = await service
    .from('profiles')
    .select('id, username, full_name, founding_designer')
    .in('id', sellerIds.length ? sellerIds : ['00000000-0000-0000-0000-000000000000']);
  const sellers = new Map(((sellerRows ?? []) as Seller[]).map(s => [s.id, s]));

  const paid = orders.filter(o => cents(o.amount) > 0);
  const free = orders.filter(o => cents(o.amount) === 0);

  type Row = {
    seller: Seller | undefined;
    sellerId: string;
    sales: number;
    freeDownloads: number;
    revenueCents: number;
    earnedCents: number;
    feeCents: number;
    discountCents: number;
    views: number;
    unfinished: Set<string>;
    liveListings: number;
    lastSale: string | null;
  };
  const rows = new Map<string, Row>();
  const row = (sellerId: string): Row => {
    let r = rows.get(sellerId);
    if (!r) {
      r = {
        seller: sellers.get(sellerId),
        sellerId,
        sales: 0,
        freeDownloads: 0,
        revenueCents: 0,
        earnedCents: 0,
        feeCents: 0,
        discountCents: 0,
        views: 0,
        unfinished: new Set<string>(),
        liveListings: 0,
        lastSale: null,
      };
      rows.set(sellerId, r);
    }
    return r;
  };
  for (const p of products) if (p.is_active) row(p.user_id).liveListings++;
  for (const s of sellerIds) row(s);
  for (const o of paid) {
    const r = row(o.seller_id);
    r.sales++;
    r.revenueCents += cents(o.amount);
    r.earnedCents += cents(o.net_amount);
    r.feeCents += cents(o.platform_fee);
    r.discountCents += cents(o.discount_amount);
    if (!r.lastSale || o.created_at > r.lastSale) r.lastSale = o.created_at;
  }
  for (const o of free) row(o.seller_id).freeDownloads++;
  for (const o of unfinished) row(o.seller_id).unfinished.add(o.stripe_session_id ?? o.id);
  for (const v of views) {
    const p = productById.get(v.product_id);
    if (p) row(p.user_id).views++;
  }

  const table = [...rows.values()].sort(
    (a, b) => b.revenueCents - a.revenueCents || b.sales - a.sales || b.views - a.views
  );
  const totals = {
    sales: paid.length,
    revenue: paid.reduce((s, o) => s + cents(o.amount), 0),
    designers: paid.reduce((s, o) => s + cents(o.net_amount), 0),
    fees: paid.reduce((s, o) => s + cents(o.platform_fee), 0),
    free: free.length,
    views: views.length,
  };
  // Most recent unfinished checkouts (one row per Stripe session), with the
  // browser/device recorded at checkout (sessions from before Dec 7, 2026
  // don't have it).
  const bySession = new Map<string, typeof unfinished>();
  for (const o of unfinished) {
    const key = o.stripe_session_id ?? o.id;
    bySession.set(key, [...(bySession.get(key) ?? []), o]);
  }
  const recentUnfinished = await Promise.all(
    [...bySession.entries()].slice(0, 20).map(async ([sessionId, rows]) => {
      let browser: string | null = null;
      let device: string | null = null;
      let enteredEmail = false;
      if (sessionId.startsWith('cs_')) {
        try {
          const session = await getStripe().checkout.sessions.retrieve(sessionId);
          const b = session.metadata?.browser as BrowserKind | undefined;
          browser = b ? (BROWSER_LABELS[b] ?? b) : null;
          device = session.metadata?.device ?? null;
          enteredEmail = !!session.customer_details?.email;
        } catch {
          // Older or test sessions: show without details.
        }
      }
      return { sessionId, rows, browser, device, enteredEmail };
    })
  );

  const name = (r: Row) => (r.seller?.username ? `@${r.seller.username}` : r.seller?.full_name || 'Unknown');
  const dayTime = (iso: string) =>
    new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'America/Denver',
    });
  const day = (iso: string) =>
    new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/Denver' });

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Sales</h1>
          <p className="mt-1 text-muted-foreground">Pattern sales by designer. Fabric is under Fabric orders.</p>
        </div>
        <div className="flex gap-1 rounded-lg border p-1">
          {RANGES.map(r => (
            <Link
              key={r.key}
              href={`/admin/sales?range=${r.key}`}
              className={`rounded-md px-3 py-1.5 text-sm ${
                r.key === range.key ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {r.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          { label: 'Paid sales', value: String(totals.sales) },
          { label: 'Shoppers paid', value: formatCents(totals.revenue) },
          { label: 'Designers earned', value: formatCents(totals.designers) },
          { label: 'Our fees', value: formatCents(totals.fees) },
          { label: 'Free downloads', value: String(totals.free) },
        ].map(t => (
          <div key={t.label} className="rounded-xl border p-4">
            <p className="text-xs font-medium text-muted-foreground">{t.label}</p>
            <p className="mt-1 text-2xl font-bold">{t.value}</p>
          </div>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">By designer</h2>
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Designer</th>
                <th className="px-4 py-3 text-right">Sales</th>
                <th className="px-4 py-3 text-right">Shoppers paid</th>
                <th className="px-4 py-3 text-right">They earned</th>
                <th className="px-4 py-3 text-right">Free downloads</th>
                <th className="px-4 py-3 text-right">Page views</th>
                <th className="px-4 py-3 text-right">Checkouts not finished</th>
                <th className="px-4 py-3 text-right">Live listings</th>
                <th className="px-4 py-3">Last sale</th>
              </tr>
            </thead>
            <tbody>
              {table.map(r => (
                <tr key={r.sellerId} className="border-t">
                  <td className="px-4 py-3">
                    {r.seller?.username ? (
                      <Link href={`/marketplace/seller/${r.seller.username}`} className="font-medium hover:underline">
                        {name(r)}
                      </Link>
                    ) : (
                      <span className="font-medium">{name(r)}</span>
                    )}
                    {r.seller?.founding_designer && (
                      <span className="ml-2 rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                        Founding
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">{r.sales}</td>
                  <td className="px-4 py-3 text-right">{formatCents(r.revenueCents)}</td>
                  <td className="px-4 py-3 text-right">
                    {formatCents(r.earnedCents)}
                    {r.discountCents > 0 && (
                      <span className="block text-xs text-muted-foreground">{formatCents(r.discountCents)} in codes</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">{r.freeDownloads}</td>
                  <td className="px-4 py-3 text-right">{r.views}</td>
                  <td className="px-4 py-3 text-right">{r.unfinished.size}</td>
                  <td className="px-4 py-3 text-right">{r.liveListings}</td>
                  <td className="px-4 py-3 text-muted-foreground">{r.lastSale ? day(r.lastSale) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">
          Page views count visits to their pattern pages ({totals.views}{' '}total in this period), not counting the
          designer viewing their own listings. Checkouts not finished: shoppers who went to the payment page but
          didn&apos;t pay.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Recent unfinished checkouts</h2>
        {recentUnfinished.length === 0 ? (
          <p className="text-sm text-muted-foreground">None in this period.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Patterns</th>
                  <th className="px-4 py-3">Shopper</th>
                  <th className="px-4 py-3">Browser</th>
                  <th className="px-4 py-3">Got as far as</th>
                </tr>
              </thead>
              <tbody>
                {recentUnfinished.map(u => (
                  <tr key={u.sessionId} className="border-t">
                    <td className="px-4 py-3 text-muted-foreground">{dayTime(u.rows[0].created_at)}</td>
                    <td className="px-4 py-3">
                      {u.rows.map(o => productById.get(o.product_id)?.title ?? 'Removed pattern').join(', ')}
                    </td>
                    <td className="px-4 py-3">{u.rows[0].buyer_id ? 'Signed in' : 'Guest'}</td>
                    <td className="px-4 py-3">
                      {u.browser ? `${u.browser}${u.device ? ` · ${u.device}` : ''}` : <span className="text-muted-foreground">Not recorded</span>}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {u.enteredEmail ? 'Typed their email, didn’t pay' : 'Opened the payment page'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Recent paid sales</h2>
        {paid.length === 0 ? (
          <p className="text-sm text-muted-foreground">No paid sales in this period.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Pattern</th>
                  <th className="px-4 py-3">Designer</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Designer got</th>
                </tr>
              </thead>
              <tbody>
                {paid.slice(0, 50).map(o => {
                  const p = productById.get(o.product_id);
                  const s = sellers.get(o.seller_id);
                  return (
                    <tr key={o.id} className="border-t">
                      <td className="px-4 py-3 text-muted-foreground">{day(o.created_at)}</td>
                      <td className="px-4 py-3">
                        {p ? (
                          <Link href={`/marketplace/product/${p.id}`} className="hover:underline">
                            {p.title}
                          </Link>
                        ) : (
                          'Removed pattern'
                        )}
                        {cents(o.discount_amount) > 0 && (
                          <span className="ml-2 text-xs text-green-700">code −{formatCents(cents(o.discount_amount))}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">{s?.username ? `@${s.username}` : s?.full_name || 'Unknown'}</td>
                      <td className="px-4 py-3 text-right">{formatCents(cents(o.amount))}</td>
                      <td className="px-4 py-3 text-right">{formatCents(cents(o.net_amount))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
