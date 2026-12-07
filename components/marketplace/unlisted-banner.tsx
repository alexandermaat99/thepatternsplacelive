import { EyeOff } from 'lucide-react';
import { ListingVisibilityButton } from '@/components/marketplace/listing-visibility-button';
import { listMissing } from '@/lib/listing-completeness';

/** Top of a draft or hidden listing: who can see it and how to publish. */
export function UnlistedBanner({
  productId,
  isOwner,
  label,
  missing,
}: {
  productId: string;
  isOwner: boolean;
  label: 'Draft' | 'Hidden';
  missing: string[];
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 rounded-xl border bg-muted/60 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <EyeOff className="mt-0.5 h-5 w-5 flex-shrink-0 text-muted-foreground" />
        <div className="text-sm">
          <p className="font-semibold">
            {label === 'Draft' ? 'Draft' : 'Hidden'}: {isOwner ? 'only you can see this listing' : 'shoppers can’t see this listing'}
          </p>
          {isOwner && (
            <p className="text-muted-foreground">
              {missing.length > 0
                ? `To publish, add ${listMissing(missing)} (use Edit Product below).`
                : 'It’s ready. Publish it when you want shoppers to see it.'}
            </p>
          )}
        </div>
      </div>
      {isOwner && missing.length === 0 && (
        <ListingVisibilityButton productId={productId} active={false} className="sm:w-auto" />
      )}
    </div>
  );
}
