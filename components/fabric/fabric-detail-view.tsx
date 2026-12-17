import { Ruler } from 'lucide-react';
import { isFabricSoldOut, type FabricPublicDetail } from '@/lib/fabric-catalog';
import { cn } from '@/lib/utils';
import { FabricDetailCarousel } from '@/components/fabric/fabric-detail-carousel';
import { FabricOrderPanel } from '@/components/fabric/fabric-order-panel';
import { FabricBackLink } from '@/components/fabric/fabric-back-link';
import { FABRIC_ORDER_SETTINGS, maxOrderableYards, type FabricShippingSettings } from '@/lib/fabric-orders';

function formatPrice(value: number | null) {
  if (value == null || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatYards(value: number | null) {
  if (value == null || !Number.isFinite(value)) return '—';
  const rounded = Math.round(value * 100) / 100;
  return `${rounded} yd`;
}

function formatWidth(value: number | null) {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${value}"`;
}

function isPublicImageUrl(url: string | null): url is string {
  if (!url || url.length > 2048) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function FabricDetailView({
  fabric,
  heldYards = 0,
  shippingSettings,
  back,
}: {
  fabric: FabricPublicDetail;
  /** Where the back link goes (defaults to all fabric). */
  back?: { href: string; label: string; patternId: string };
  shippingSettings: FabricShippingSettings;
  /** Yards held in other shoppers' unpaid checkouts. */
  heldYards?: number;
}) {
  const title = fabric.name?.trim() || 'Unnamed fabric';
  const imageAlt = `${title} — SKU ${fabric.sku}`;
  const galleryUrls = fabric.photo_urls.filter((u): u is string => isPublicImageUrl(u));
  const soldOut = isFabricSoldOut(fabric.current_quantity);

  return (
    <div className="space-y-8">
      <FabricBackLink href={back?.href ?? '/fabric'} label={back?.label ?? 'All fabric'} patternId={back?.patternId} />

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-10 lg:items-start">
        {galleryUrls.length > 0 ? (
          <FabricDetailCarousel urls={galleryUrls} alt={imageAlt} />
        ) : (
          <div className="relative aspect-[4/5] w-full max-w-xl mx-auto lg:mx-0 rounded-lg border border-border bg-muted overflow-hidden">
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground">
              <Ruler className="h-12 w-12 opacity-40" aria-hidden />
              <span className="text-sm">Photo coming soon</span>
            </div>
          </div>
        )}

        <div className="space-y-6 min-w-0">
          <header className="space-y-2">
            {soldOut && heldYards > 0 ? (
              <p className="inline-flex items-center rounded-md border border-amber-400 bg-amber-100 px-2.5 py-1 text-sm font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-100">
                Held in a checkout
              </p>
            ) : soldOut ? (
              <p className="inline-flex items-center rounded-md bg-brand-soft text-brand-deep border border-brand-line px-2.5 py-1 text-sm font-semibold">
                Sold out
              </p>
            ) : null}
            {soldOut && heldYards > 0 && (
              <p className="text-sm text-muted-foreground">
                Someone is checking out with the last of this fabric. If they don&apos;t complete
                their purchase within {FABRIC_ORDER_SETTINGS.holdMinutes} minutes, it will be
                available again.
              </p>
            )}
            <h1
              className={cn(
                'text-3xl sm:text-4xl font-bold tracking-tight',
                soldOut && 'text-muted-foreground'
              )}
            >
              {title}
            </h1>
            <p className="font-mono text-sm text-muted-foreground break-all">
              {fabric.boltCount > 1 ? 'Base SKU ' : 'SKU '}
              {fabric.sku}
              {fabric.boltCount > 1 ? (
                <span className="block text-xs font-sans text-muted-foreground mt-1">
                  {fabric.boltCount} bolts — totals below include all bolts.
                </span>
              ) : null}
            </p>
          </header>

          <dl className="grid grid-cols-[minmax(0,8rem)_1fr] gap-x-4 gap-y-3 text-sm sm:text-base border-y border-border py-6">
            <dt className="text-muted-foreground">Price / yd</dt>
            <dd className="font-semibold tabular-nums">{formatPrice(fabric.sell_price)}</dd>
            <dt className="text-muted-foreground">Total yards left</dt>
            <dd className={cn('tabular-nums', soldOut && 'font-semibold text-brand-ink')}>
              {soldOut ? 'Sold out' : formatYards(fabric.current_quantity)}
            </dd>
            <dt className="text-muted-foreground">Width</dt>
            <dd className="tabular-nums">{formatWidth(fabric.width)}</dd>
            <dt className="text-muted-foreground">Fiber</dt>
            <dd>{fabric.fiber?.trim() || '—'}</dd>
            <dt className="text-muted-foreground">Weave</dt>
            <dd>{fabric.weave?.trim() || '—'}</dd>
          </dl>

          {!soldOut && fabric.sell_price != null && (
            <FabricOrderPanel
              baseSku={fabric.sku}
              name={title}
              pricePerYard={fabric.sell_price}
              photoUrl={galleryUrls[0] ?? null}
              maxYards={maxOrderableYards(fabric.bolts)}
              shippingSettings={shippingSettings}
            />
          )}

          {fabric.bolts.length > 1 ? (
            <section className="space-y-2">
              <h2 className="text-lg font-semibold">Yardage by bolt</h2>
              <ul className="rounded-md border border-border divide-y divide-border text-sm">
                {fabric.bolts.map(b => {
                  const boltSoldOut = isFabricSoldOut(b.current_quantity);
                  return (
                    <li
                      key={b.sku}
                      className={cn(
                        'flex flex-wrap items-baseline justify-between gap-2 px-3 py-2',
                        boltSoldOut && 'bg-brand-soft dark:bg-rose-950/30'
                      )}
                    >
                      <span className={cn('text-muted-foreground', boltSoldOut && 'text-brand-deep/80 dark:text-rose-300/80')}>
                        {b.label}{' '}
                        <span className="font-mono text-foreground/90">({b.sku})</span>
                      </span>
                      <span
                        className={cn(
                          'tabular-nums font-medium',
                          boltSoldOut && 'font-semibold text-brand-ink'
                        )}
                      >
                        {boltSoldOut ? 'Sold out' : formatYards(b.current_quantity)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
