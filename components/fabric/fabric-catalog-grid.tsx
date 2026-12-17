import Image from '@/components/safe-image';
import Link from 'next/link';
import { Ruler } from 'lucide-react';
import { isFabricSoldOut, type FabricCatalogRow } from '@/lib/fabric-catalog';
import { cn } from '@/lib/utils';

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

function isPublicImageUrl(url: string | null): url is string {
  if (!url || url.length > 2048) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function FabricCatalogGrid({ rows }: { rows: FabricCatalogRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="text-center text-muted-foreground py-16">
        No fabric listings are available right now. Check back soon.
      </p>
    );
  }

  return (
    <ul className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6 list-none p-0 m-0">
      {rows.map((row, index) => {
        const showImage = isPublicImageUrl(row.photo_url);
        // Few eager images keep LCP tight; remaining images lazy-load in the viewport.
        const priority = index < 4;
        const label = row.name?.trim() || 'Fabric';
        const imageAlt = `${label} — SKU ${row.sku}`;

        const href = `/fabric/${encodeURIComponent(row.sku)}`;
        const soldOut = isFabricSoldOut(row.current_quantity);

        return (
          <li key={row.sku} className="[content-visibility:auto] [contain-intrinsic-size:320px]">
            <Link
              href={href}
              className={cn(
                'block h-full rounded-lg border border-border bg-card text-card-foreground shadow-sm overflow-hidden transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background',
                soldOut
                  ? 'opacity-[0.82] grayscale-[0.25] hover:opacity-90 hover:shadow-sm'
                  : 'hover:shadow-md hover:border-primary/35'
              )}
              aria-label={
                soldOut
                  ? `${label}, SKU ${row.sku}, sold out`
                  : `View details for ${label}, SKU ${row.sku}`
              }
            >
              <div className="relative aspect-[4/5] w-full bg-muted">
                {showImage ? (
                  <Image
                    src={row.photo_url!}
                    alt={imageAlt}
                    fill
                    className="object-cover"
                    sizes="(max-width: 1023px) 50vw, (max-width: 1279px) 33vw, 300px"
                    quality={85}
                    priority={priority}
                    decoding="async"
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                    <Ruler className="h-10 w-10 opacity-40" aria-hidden />
                    <span className="text-xs">Photo coming soon</span>
                  </div>
                )}
                {soldOut ? (
                  <>
                    <div
                      className="absolute inset-0 z-10 bg-rose-950/15 pointer-events-none"
                      aria-hidden
                    />
                    <span className="absolute left-2 top-2 z-20 rounded-md bg-brand-soft text-brand-deep border border-brand-line px-3.5 py-2 text-base font-semibold shadow-md">
                      Sold out
                    </span>
                  </>
                ) : null}
              </div>
              <div className="p-3 sm:p-4 space-y-2">
                <h2
                  className={cn(
                    'font-semibold text-sm sm:text-base leading-snug line-clamp-2 min-h-[2.25rem] sm:min-h-[2.5rem]',
                    soldOut && 'text-muted-foreground'
                  )}
                >
                  {row.name?.trim() || 'Unnamed fabric'}
                </h2>
                <dl className="grid grid-cols-[auto_1fr] gap-x-2 sm:gap-x-3 gap-y-1 text-xs sm:text-sm">
                  <dt className="text-muted-foreground">SKU</dt>
                  <dd className="font-mono text-xs sm:text-sm break-all">{row.sku}</dd>
                  {row.boltCount > 1 ? (
                    <>
                      <dt className="text-muted-foreground">Bolts</dt>
                      <dd className="tabular-nums">{row.boltCount}</dd>
                    </>
                  ) : null}
                  <dt className="text-muted-foreground">Price / yd</dt>
                  <dd className="font-medium tabular-nums">{formatPrice(row.sell_price)}</dd>
                  <dt className="text-muted-foreground">Yards left</dt>
                  <dd className={cn('tabular-nums', soldOut && 'font-semibold text-brand-ink')}>
                    {soldOut ? 'Sold out' : formatYards(row.current_quantity)}
                  </dd>
                </dl>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
