import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { ListingFlagActions } from '@/components/admin/listing-flag-actions';
import { ListingReviewActions } from '@/components/admin/listing-review-actions';
import { RequestReviewForm } from '@/components/admin/request-review-form';

export const metadata = { title: 'Listing reports', robots: { index: false, follow: false } };

type ReviewRow = {
  id: string;
  product_id: string;
  status: 'awaiting_seller' | 'submitted';
  reason: string;
  message: string;
  requested_at: string;
  respond_by: string;
  proof_images: string[];
  seller_note: string | null;
  submitted_at: string | null;
  products: { title: string; profiles: { username: string | null } | null } | null;
};

const FLAG_TO_REVIEW_REASON: Record<string, string> = {
  'Looks AI-generated': 'Looks AI-generated',
  'Photo labeled AI-generated in its metadata': 'Photo labeled AI-generated',
  'Copied or stolen design': 'Ownership question',
};

type Row = {
  id: string;
  product_id: string;
  source: 'image_metadata' | 'report';
  reason: string;
  detail: string | null;
  reporter_email: string | null;
  created_at: string;
  products: { title: string; profiles: { username: string | null } | null } | null;
};

const REASON_TO_HIDE_REASON: Record<string, string> = {
  'Looks AI-generated': 'AI-generated pattern',
  'Photo labeled AI-generated in its metadata': 'AI-generated pattern',
  'Copied or stolen design': 'Copyright / not the seller’s to sell',
  'Not a pattern (a service or something else)': 'Service, not a pattern',
  'Misleading or inaccurate': 'Misleading listing',
  'Spam or offensive': 'Spam or low quality',
};

export default async function ListingReportsPage() {
  const supabase = await createClient();
  const [{ data, error }, { data: hidden }, { data: reviewData }] = await Promise.all([
    supabase
      .from('listing_flags')
      .select('id, product_id, source, reason, detail, reporter_email, created_at, products(title, profiles:user_id(username))')
      .is('resolved_at', null)
      .order('created_at', { ascending: false }),
    supabase.from('product_moderation').select('product_id'),
    supabase
      .from('listing_reviews')
      .select('id, product_id, status, reason, message, requested_at, respond_by, proof_images, seller_note, submitted_at, products(title, profiles:user_id(username))')
      .in('status', ['awaiting_seller', 'submitted'])
      .order('submitted_at', { ascending: false, nullsFirst: false }),
  ]);
  const reviews = (reviewData ?? []) as unknown as ReviewRow[];
  const reviewIds = new Set(reviews.map(r => r.product_id));
  const rows = (data ?? []) as unknown as Row[];
  const hiddenIds = new Set((hidden ?? []).map(h => h.product_id));

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Listing reports</h1>
        <p className="text-muted-foreground mt-1">
          Listings that need a look: reports from shoppers, and photos whose file metadata says
          they were made with AI. Nothing here is hidden automatically. An AI label can also mean an
          AI-edited photo, so check the listing before hiding it.
        </p>
      </div>

      {reviews.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">In review ({reviews.length})</h2>
          <p className="text-sm text-muted-foreground">
            Hidden from shoppers until you approve or remove them. Designers see the message and can
            upload proof from their listing page.
          </p>
          <div className="divide-y rounded-lg border">
            {reviews.map(r => {
              const overdue = r.status === 'awaiting_seller' && new Date(r.respond_by) < new Date();
              return (
                <div key={r.id} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        r.status === 'submitted'
                          ? 'bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200'
                          : overdue
                            ? 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200'
                            : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
                      }`}
                    >
                      {r.status === 'submitted' ? 'Proof submitted' : overdue ? 'No response, past deadline' : 'Waiting for designer'}
                    </span>
                    <span className="text-xs text-muted-foreground">{r.reason}</span>
                  </div>
                  <div>
                    <Link href={`/marketplace/product/${r.product_id}`} className="font-semibold hover:underline">
                      {r.products?.title ?? 'Deleted product'}
                    </Link>
                    <p className="text-sm text-muted-foreground">
                      {r.products?.profiles?.username ? `@${r.products.profiles.username} · ` : ''}
                      Requested {new Date(r.requested_at).toLocaleDateString()}
                      {r.status === 'awaiting_seller' && ` · respond by ${new Date(r.respond_by).toLocaleDateString()}`}
                      {r.submitted_at && ` · sent ${new Date(r.submitted_at).toLocaleDateString()}`}
                    </p>
                  </div>
                  {r.proof_images.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {r.proof_images.map(src => (
                        <a key={src} href={src} target="_blank" rel="noopener noreferrer" className="block">
                          <img src={src} alt="Proof photo" className="h-28 w-28 rounded-md border object-cover" />
                        </a>
                      ))}
                    </div>
                  )}
                  {r.seller_note && (
                    <p className="whitespace-pre-wrap rounded-md bg-muted p-3 text-sm">
                      <span className="font-medium">Designer&apos;s note:</span> {r.seller_note}
                    </p>
                  )}
                  <ListingReviewActions
                    reviewId={r.id}
                    hasProof={r.proof_images.length > 0}
                    waiting={r.status === 'awaiting_seller'}
                    overdue={overdue}
                  />
                </div>
              );
            })}
          </div>
        </section>
      )}

      <h2 className="text-xl font-semibold">Reports</h2>
      {error ? (
        <p className="text-sm text-destructive">
          Couldn&apos;t load reports ({error.message}). If the table doesn&apos;t exist yet, run{' '}
          <code>sql/add-trust-and-fabric-points.sql</code> in Supabase.
        </p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No open reports.</p>
      ) : (
        <div className="divide-y rounded-lg border">
          {rows.map(row => (
            <div key={row.id} className="flex flex-col sm:flex-row sm:items-start gap-3 p-4">
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      row.source === 'report'
                        ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
                        : 'bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200'
                    }`}
                  >
                    {row.source === 'report' ? 'Shopper report' : 'Photo metadata'}
                  </span>
                  {hiddenIds.has(row.product_id) && (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-900 dark:bg-red-950 dark:text-red-200">
                      Already hidden
                    </span>
                  )}
                </div>
                <Link href={`/marketplace/product/${row.product_id}`} className="font-semibold hover:underline">
                  {row.products?.title ?? 'Deleted product'}
                </Link>
                <p className="text-sm text-muted-foreground">
                  {row.products?.profiles?.username ? `@${row.products.profiles.username} · ` : ''}
                  {new Date(row.created_at).toLocaleString()}
                  {row.source === 'report' && row.reporter_email ? ` · from ${row.reporter_email}` : ''}
                </p>
                <p className="text-sm font-medium">{row.reason}</p>
                {row.detail && <p className="text-sm whitespace-pre-wrap text-muted-foreground">{row.detail}</p>}
              </div>
              <div className="flex flex-col items-end gap-2">
                <ListingFlagActions
                  flagId={row.id}
                  productId={row.product_id}
                  reason={REASON_TO_HIDE_REASON[row.reason] ?? row.reason}
                  alreadyHidden={hiddenIds.has(row.product_id)}
                />
                {!reviewIds.has(row.product_id) && (
                  <RequestReviewForm productId={row.product_id} defaultReason={FLAG_TO_REVIEW_REASON[row.reason]} />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
