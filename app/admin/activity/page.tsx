import Link from 'next/link';
import { createServiceRoleClient } from '@/lib/supabase/service-role';

export const metadata = { title: 'Activity', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

type Entry = {
  id: number;
  created_at: string;
  kind: string;
  actor_id: string | null;
  product_id: string | null;
  seller_id: string | null;
  details: {
    title?: string | null;
    amount?: number | null;
    price?: number | null;
    guest?: boolean;
    new?: boolean;
    reason?: string | null;
    username?: string | null;
    backfilled?: boolean;
    approx_time?: boolean;
  };
};

const FILTERS = [
  { key: 'all', label: 'All', kinds: null },
  { key: 'checkouts', label: 'Checkouts & sales', kinds: ['checkout_started', 'checkout_abandoned', 'sale', 'free_download'] },
  {
    key: 'listings',
    label: 'Listings',
    kinds: ['listing_created', 'listing_draft', 'listing_published', 'listing_hidden', 'listing_deleted', 'admin_hid', 'admin_unhid'],
  },
  { key: 'accounts', label: 'New accounts', kinds: ['signup'] },
] as const;

const DOT: Record<string, string> = {
  sale: 'bg-green-500',
  free_download: 'bg-green-300',
  checkout_started: 'bg-sky-400',
  checkout_abandoned: 'bg-amber-400',
  listing_created: 'bg-rose-400',
  listing_draft: 'bg-neutral-300',
  listing_published: 'bg-rose-400',
  listing_hidden: 'bg-neutral-500',
  listing_deleted: 'bg-red-500',
  admin_hid: 'bg-red-400',
  admin_unhid: 'bg-red-200',
  signup: 'bg-violet-400',
};

const money = (n: number | null | undefined) => `$${Number(n || 0).toFixed(2)}`;

/** Admin: everything happening on the site, newest first. Filled by database triggers. */
export default async function AdminActivityPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show } = await searchParams;
  const filter = FILTERS.find(f => f.key === show) ?? FILTERS[0];
  const service = createServiceRoleClient();

  let query = service
    .from('activity_log')
    .select('id, created_at, kind, actor_id, product_id, seller_id, details')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(300);
  if (filter.kinds) query = query.in('kind', [...filter.kinds]);
  const { data, error } = await query;
  const entries = (data ?? []) as Entry[];

  const ids = [...new Set(entries.flatMap(e => [e.actor_id, e.seller_id]).filter((x): x is string => !!x))];
  const { data: people } = ids.length
    ? await service.from('profiles').select('id, username, full_name, admin').in('id', ids)
    : { data: [] as { id: string; username: string | null; full_name: string | null; admin: boolean | null }[] };
  const byId = new Map((people ?? []).map(p => [p.id, p]));
  const handle = (id: string | null) => {
    const p = id ? byId.get(id) : null;
    return p?.username ? `@${p.username}` : p?.full_name || null;
  };

  const describe = (e: Entry) => {
    const title = e.details.title ?? 'a listing';
    const seller = handle(e.seller_id) ?? 'A designer';
    const actor = handle(e.actor_id);
    const actorIsAdmin = !!(e.actor_id && byId.get(e.actor_id)?.admin && e.actor_id !== e.seller_id);
    const buyer = e.details.guest ? 'A guest' : actor ?? 'A shopper';
    // Listing changes: who flipped it (the designer, an admin, or the site itself).
    const by = actorIsAdmin ? `${actor} (admin)` : e.actor_id ? actor ?? seller : `${seller}'s listing was`;
    const viaSite = !e.actor_id;
    switch (e.kind) {
      case 'checkout_started':
        return { who: buyer, what: `started checkout for`, title, extra: money(e.details.amount) };
      case 'checkout_abandoned':
        return { who: buyer, what: `didn't finish checkout for`, title, extra: money(e.details.amount) };
      case 'sale':
        return { who: buyer, what: 'bought', title, extra: `${money(e.details.amount)} · ${seller}` };
      case 'free_download':
        return { who: buyer, what: 'downloaded (free)', title, extra: seller };
      case 'listing_created':
        return { who: seller, what: 'listed', title, extra: null };
      case 'listing_draft':
        return { who: seller, what: 'saved a draft:', title, extra: null };
      case 'listing_published':
        return viaSite
          ? { who: `${seller}'s listing was`, what: e.details.new ? 'listed:' : 'published:', title, extra: null }
          : { who: by, what: e.details.new ? 'listed' : 'published', title, extra: null };
      case 'listing_hidden':
        return { who: viaSite ? `${seller}'s listing was` : by, what: viaSite ? 'hidden:' : 'hid', title, extra: null };
      case 'listing_deleted':
        return { who: viaSite ? `${seller}'s listing was` : by, what: viaSite ? 'deleted:' : 'deleted', title, extra: null };
      case 'admin_hid':
        return { who: actor ?? 'An admin', what: 'hid (admin)', title, extra: `${seller}${e.details.reason ? ` · “${e.details.reason}”` : ''}` };
      case 'admin_unhid':
        return { who: actor ?? 'An admin', what: 'unhid (admin)', title, extra: seller };
      case 'signup':
        return { who: e.details.username ? `@${e.details.username}` : 'Someone', what: 'created an account', title: null, extra: null };
      default:
        return { who: actor ?? seller, what: e.kind, title, extra: null };
    }
  };

  const dayKey = (iso: string) =>
    new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'America/Denver' });
  const time = (iso: string) =>
    new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Denver' });

  const groups: { day: string; items: Entry[] }[] = [];
  for (const e of entries) {
    const d = dayKey(e.created_at);
    const last = groups[groups.length - 1];
    if (last?.day === d) last.items.push(e);
    else groups.push({ day: d, items: [e] });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Activity</h1>
          <p className="mt-1 text-muted-foreground">Checkouts, sales, listings and new accounts, newest first (Mountain time).</p>
        </div>
        <div className="flex flex-wrap gap-1 rounded-lg border p-1">
          {FILTERS.map(f => (
            <Link
              key={f.key}
              href={`/admin/activity?show=${f.key}`}
              className={`rounded-md px-3 py-1.5 text-sm ${
                f.key === filter.key ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {f.label}
            </Link>
          ))}
        </div>
      </div>

      {error ? (
        <p className="text-sm text-destructive">
          Couldn&apos;t load activity ({error.message}). If the table doesn&apos;t exist yet, run{' '}
          <code>sql/add-activity-log.sql</code> in Supabase.
        </p>
      ) : entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing yet.</p>
      ) : (
        groups.map(g => (
          <section key={g.day} className="space-y-2">
            <h2 className="text-sm font-semibold text-muted-foreground">{g.day}</h2>
            <ul className="divide-y rounded-xl border">
              {g.items.map(e => {
                const d = describe(e);
                return (
                  <li key={e.id} className="flex items-start gap-3 px-4 py-3 text-sm">
                    <span className="w-16 flex-shrink-0 text-muted-foreground">{time(e.created_at)}</span>
                    <span className={`mt-1.5 h-2 w-2 flex-shrink-0 rounded-full ${DOT[e.kind] ?? 'bg-neutral-300'}`} />
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{d.who}</span> {d.what}{' '}
                      {d.title &&
                        (e.product_id ? (
                          <Link href={`/marketplace/product/${e.product_id}`} className="underline-offset-2 hover:underline">
                            {d.title}
                          </Link>
                        ) : (
                          <span>{d.title}</span>
                        ))}
                      {d.extra && <span className="text-muted-foreground"> · {d.extra}</span>}
                      {e.details.backfilled && (
                        <span className="ml-1 text-xs text-muted-foreground">
                          (from history{e.details.approx_time ? ', approx. time' : ''})
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
      {entries.length === 300 && <p className="text-xs text-muted-foreground">Showing the latest 300.</p>}
    </div>
  );
}
