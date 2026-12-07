'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from '@/components/safe-image';
import Link from 'next/link';
import { Check, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFabricCart } from '@/hooks/useFabricCart';
import { suggestFabrics, type OrderableFabric } from '@/lib/fabric-match';
import { formatYardage, type FabricRequirements } from '@/lib/fabric-requirements';
import { formatCents } from '@/lib/fabric-orders';
import { FABRIC_BACK_KEY } from '@/components/fabric/fabric-back-link';

/** "Buy fabric for this pattern": in-stock fabrics that suit it, with the right yardage. */
export function PatternFabricSuggestions({
  productId,
  requirements,
  fabrics,
}: {
  /** The pattern, so the fabric page can link back to it. */
  productId: string;
  requirements: FabricRequirements;
  fabrics: OrderableFabric[];
}) {
  const [sizeIndex, setSizeIndex] = useState(0);
  const { add, items } = useFabricCart();
  const suggestions = useMemo(
    () => suggestFabrics(requirements, sizeIndex, fabrics),
    [requirements, sizeIndex, fabrics]
  );
  const inCart = (sku: string) => items.find(i => i.baseSku === sku)?.yards ?? 0;
  const rememberPattern = () => {
    try {
      sessionStorage.setItem(FABRIC_BACK_KEY, productId);
    } catch {}
  };

  // Arriving via a #buy-fabric link (e.g. opened in a new tab): images above
  // load after the browser jumps to the section and push it down, so jump
  // once more after they've loaded. Only on arrival, never after the
  // shopper starts scrolling.
  useEffect(() => {
    if (window.location.hash !== '#buy-fabric') return;
    let userScrolled = false;
    const mark = () => {
      userScrolled = true;
    };
    window.addEventListener('wheel', mark, { passive: true, once: true });
    window.addEventListener('touchmove', mark, { passive: true, once: true });
    const t = setTimeout(() => {
      if (!userScrolled) document.getElementById('buy-fabric')?.scrollIntoView({ block: 'start' });
    }, 700);
    return () => {
      clearTimeout(t);
      window.removeEventListener('wheel', mark);
      window.removeEventListener('touchmove', mark);
    };
  }, []);

  return (
    <section id="buy-fabric" className="border-t pt-4 space-y-3 scroll-mt-20" aria-labelledby="buy-fabric-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="buy-fabric-heading" className="font-semibold">
          Buy fabric for this pattern
        </h3>
        {requirements.sizes.length > 1 && (
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Your size</span>
            <select
              value={sizeIndex}
              onChange={e => setSizeIndex(Number(e.target.value))}
              className="h-8 rounded-md border bg-transparent px-2 text-sm"
            >
              {requirements.sizes.map((s, i) => (
                <option key={i} value={i}>
                  {s.label} ({formatYardage(s.yards)})
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {suggestions.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          None of our in-stock fabrics are a match for this size right now.{' '}
          <Link href="/fabric" className="underline underline-offset-4">
            Browse all fabric
          </Link>
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3">
          {suggestions.map(({ fabric, yards, total }) => {
            const already = inCart(fabric.baseSku);
            const href = `/fabric/${encodeURIComponent(fabric.baseSku)}?pattern=${productId}`;
            return (
              <li key={fabric.baseSku} className="flex flex-col rounded-lg border p-2.5">
                <Link href={href} onClick={rememberPattern} className="block">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-muted">
                    {fabric.photoUrl && (
                      <Image
                        src={fabric.photoUrl}
                        alt={fabric.name}
                        fill
                        sizes="(max-width: 1023px) 45vw, 220px"
                        quality={85}
                        className="object-cover"
                      />
                    )}
                  </div>
                </Link>
                <div className="mt-2 flex flex-1 flex-col gap-1">
                  <Link href={href} onClick={rememberPattern} className="line-clamp-2 text-sm font-medium leading-snug hover:underline">
                    {fabric.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {[fabric.weave, fabric.fiber, fabric.widthInches ? `${fabric.widthInches}" wide` : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <p className="mt-auto pt-1 text-sm">
                    <strong>{formatYardage(yards)}</strong> · {formatCents(Math.round(total * 100))}
                  </p>
                  {already >= yards ? (
                    <Link
                      href="/cart"
                      className="inline-flex items-center gap-1 text-xs font-medium text-green-700 dark:text-green-400"
                    >
                      <Check className="h-3.5 w-3.5" /> In your cart
                    </Link>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 w-full text-xs"
                      onClick={() =>
                        add(
                          {
                            baseSku: fabric.baseSku,
                            name: fabric.name,
                            yards: yards - already,
                            pricePerYard: fabric.pricePerYard,
                            photoUrl: fabric.photoUrl,
                          },
                          fabric.maxCut
                        )
                      }
                    >
                      <ShoppingBag className="h-3.5 w-3.5 mr-1" /> Add {formatYardage(yards)}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">
        Amounts match what the pattern calls for, with extra for fabrics narrower than the
        pattern&apos;s, rounded up to the nearest ¼ yd. Allow a little more for matching stripes,
        plaids, or one-way prints.
      </p>
    </section>
  );
}
