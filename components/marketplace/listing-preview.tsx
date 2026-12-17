'use client';

import { Eye } from 'lucide-react';
import { EmbroideryDetailsDisplay } from '@/components/marketplace/embroidery-details-display';
import { normalizeEmbroideryDetails, type EmbroideryDetails } from '@/lib/embroidery';
import { ProductCard } from '@/components/marketplace/product-card';
import { FabricRequirementsDisplay } from '@/components/marketplace/fabric-requirements-display';
import { normalizeFabricRequirements, type FabricRequirements } from '@/lib/fabric-requirements';
import { YarnRequirementsDisplay } from '@/components/marketplace/yarn-requirements-display';
import {
  normalizeYarnRequirements,
  usesYarn,
  type Craft,
  type YarnRequirements,
} from '@/lib/yarn-requirements';
import { getDifficultyLabel } from '@/lib/constants';
import { formatCents } from '@/lib/fabric-orders';

/**
 * Live preview shown next to the sell form: the marketplace card exactly as
 * shoppers will see it, plus the top of the product page.
 */
export function ListingPreview({
  title,
  description,
  price,
  isFree,
  images,
  difficulty,
  categories,
  username,
  fabricRequirements,
  craft = 'sewing',
  yarnRequirements = null,
  embroideryDetails = null,
  sewnSample = false,
}: {
  title: string;
  description: string;
  price: string;
  isFree: boolean;
  images: string[];
  difficulty: string;
  categories: string;
  username: string | null;
  fabricRequirements: FabricRequirements | null;
  craft?: Craft;
  yarnRequirements?: YarnRequirements | null;
  embroideryDetails?: EmbroideryDetails | null;
  sewnSample?: boolean;
}) {
  const priceNumber = isFree ? 0 : parseFloat(price) || 0;
  const categoryList = categories
    .split(',')
    .map(c => c.trim())
    .filter(Boolean);
  const yarnBased = usesYarn(craft);
  const isEmbroidery = craft === 'embroidery';
  const requirements = yarnBased || isEmbroidery ? null : normalizeFabricRequirements(fabricRequirements);
  const embroidery = isEmbroidery ? normalizeEmbroideryDetails(embroideryDetails) : null;
  const yarn = yarnBased ? normalizeYarnRequirements(yarnRequirements) : null;

  const product = {
    id: 'preview',
    title: title.trim() || 'Your pattern title',
    description,
    price: priceNumber,
    currency: 'USD',
    image_url: images[0] ?? undefined,
    images,
    category: categoryList[0] ?? '',
    difficulty: difficulty || null,
    is_free: isFree,
    sewn_sample: sewnSample,
    craft,
    profiles: username ? { username } : undefined,
    product_categories: categoryList.map(name => ({
      category: { id: name, name, slug: name.toLowerCase().replace(/\s+/g, '-') },
    })),
  };

  return (
    <aside className="space-y-4" aria-label="Listing preview">
      <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Eye className="h-4 w-4" /> Preview: how shoppers will see it
      </p>

      <div className="pointer-events-none select-none max-w-[280px]" aria-hidden="true">
        <ProductCard product={product as never} preview hideFavorite />
      </div>

      <div className="rounded-lg border p-4 space-y-3 text-sm">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Product page</p>
        <div>
          <p className="text-lg font-semibold leading-snug">{product.title}</p>
          <p className="font-medium text-primary">
            {isFree || priceNumber === 0 ? 'Free' : formatCents(Math.round(priceNumber * 100))}
            {difficulty && <span className="ml-2 font-normal text-muted-foreground">· {getDifficultyLabel(difficulty)}</span>}
          </p>
          {username && <p className="text-muted-foreground">@{username}</p>}
        </div>
        <p className="text-muted-foreground whitespace-pre-line line-clamp-6">
          {description.trim() || 'Your description will appear here.'}
        </p>
        {embroidery ? (
          <EmbroideryDetailsDisplay details={embroidery} />
        ) : isEmbroidery ? (
          <p className="text-xs text-muted-foreground">
            Tip: add the formats and design sizes so buyers know it fits their machine and hoop.
          </p>
        ) : requirements ? (
          <FabricRequirementsDisplay requirements={requirements} />
        ) : yarn ? (
          <YarnRequirementsDisplay requirements={yarn} craft={craft} />
        ) : (
          <p className="text-xs text-muted-foreground">
            {yarnBased
              ? 'Tip: add "Yarn needed" so buyers know whether their yarn will work.'
              : 'Tip: add "Fabric needed" so buyers know how much fabric to buy.'}
          </p>
        )}
      </div>
    </aside>
  );
}
