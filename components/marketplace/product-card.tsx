'use client';

import { FoundingDesignerBadge } from '@/components/marketplace/founding-designer-badge';
import { SewnSampleBadge, VerifiedSampleBadge } from '@/components/marketplace/sewn-sample';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { formatAmountForDisplay } from '@/lib/utils-client';
import Link from 'next/link';
import Image from '@/components/safe-image';
import { getDifficultyLabel, getDifficultyColor } from '@/lib/constants';
import { Heart, Star } from 'lucide-react';
import { useFavorites } from '@/hooks/useFavorites';
import { useToast } from '@/contexts/toast-context';
import { useAuth } from '@/contexts/auth-context';
import { AuthPromptDialog } from '@/components/auth-prompt-dialog';

interface Category {
  id: string;
  name: string;
  slug: string;
}

interface Product {
  id: string;
  title: string;
  description: string;
  price: number;
  currency: string;
  image_url?: string;
  images?: string[];
  category: string; // Keep for backward compatibility
  difficulty?: string | null;
  profiles?: {
    full_name?: string;
    username?: string;
    avatar_url?: string;
    founding_designer?: boolean | null;
  };
  product_categories?: Array<{
    category: Category;
  }>;
  is_free?: boolean;
  sewn_sample?: boolean | null;
  craft?: string | null;
  sample_verified?: boolean | null;
}

interface ProductCardProps {
  product: Product;
  hideFavorite?: boolean;
  /** Admin-only: listing is hidden by an admin (never passed for other viewers). */
  adminHidden?: boolean;
  /** Sell-form preview: no reviews fetch, no links, no favorite button. */
  preview?: boolean;
  /** Above the fold (first row): load the photo right away instead of lazily. */
  priority?: boolean;
  /** Seller's own dashboard: "Draft" or "Hidden" strip on unlisted listings. */
  unlistedLabel?: 'Draft' | 'Hidden' | null;
}

// Matches FoundingDesignerBadge's small size so the badge row lines up.
const SMALL_BADGE = 'whitespace-nowrap px-1.5 py-0.5 text-[10px] [&_svg]:h-2.5 [&_svg]:w-2.5';

export function ProductCard({
  product,
  hideFavorite = false,
  adminHidden = false,
  preview = false,
  priority = false,
  unlistedLabel = null,
}: ProductCardProps) {
  const router = useRouter();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { showToast } = useToast();
  const { user } = useAuth();
  const [isHovered, setIsHovered] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [showAuthDialog, setShowAuthDialog] = useState(false);
  const [averageRating, setAverageRating] = useState<number | null>(null);
  const [reviewCount, setReviewCount] = useState(0);

  // Get the first image from images array or fallback to image_url
  const getImageUrl = () => {
    if (product.images && Array.isArray(product.images) && product.images.length > 0) {
      return product.images[0];
    }
    return product.image_url;
  };

  const imageUrl = getImageUrl();
  const favorited = isFavorite(product.id);

  // Check if product is free (either by is_free field or "free" category)
  const isFree =
    product.is_free ||
    product.price === 0 ||
    (product.product_categories &&
      product.product_categories.some(
        (pc: any) => pc.category?.slug === 'free' || pc.category?.name?.toLowerCase() === 'free'
      ));

  // Fetch reviews to calculate average rating
  useEffect(() => {
    if (preview) return;
    const fetchReviews = async () => {
      try {
        const response = await fetch(`/api/reviews?productId=${product.id}`);
        const data = await response.json();

        if (data.reviews && data.reviews.length > 0) {
          const ratings = data.reviews.map((r: { rating: number }) => r.rating);
          const avg =
            ratings.reduce((sum: number, rating: number) => sum + rating, 0) / ratings.length;
          setAverageRating(avg);
          setReviewCount(data.reviews.length);
        }
      } catch (error) {
        // Silently fail - reviews are optional
        console.error('Error fetching reviews:', error);
      }
    };

    fetchReviews();
  }, [product.id, preview]);

  const handleFavoriteClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isToggling) return;

    // Check if user is authenticated
    if (!user) {
      setShowAuthDialog(true);
      return;
    }

    setIsToggling(true);
    const wasFavorite = favorited;
    const isNowFavorite = await toggleFavorite(product.id);
    setIsToggling(false);

    // Show toast notification
    if (isNowFavorite && !wasFavorite) {
      showToast('Successfully added to your favorites', 'success');
    } else if (!isNowFavorite && wasFavorite) {
      showToast('Removed from your favorites', 'info');
    }
  };

  return (
    <Card
      className="overflow-hidden hover:shadow-lg transition-shadow relative group"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <Link href={`/marketplace/product/${product.id}`} className="w-full">
        <div className="aspect-square relative overflow-hidden">
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={product.title}
              fill
              className="object-cover"
              sizes="(max-width: 1023px) 50vw, 300px"
              preload={priority}
            />
          ) : (
            <div className="w-full h-full bg-muted flex items-center justify-center">
              <span className="text-muted-foreground">No image</span>
            </div>
          )}
          {unlistedLabel && !adminHidden && (
            <div className="absolute inset-x-0 bottom-0 bg-foreground/80 px-2 py-1 text-center text-xs font-semibold text-background">
              {unlistedLabel === 'Draft' ? 'Draft · only you can see it' : 'Hidden · only you can see it'}
            </div>
          )}
          {adminHidden && (
            <div className="absolute inset-x-0 bottom-0 bg-red-600/90 px-2 py-1 text-center text-xs font-semibold text-white">
              Hidden by admin
            </div>
          )}
          {/* Difficulty badge - top left */}
          {product.difficulty && (
            <div
              className="absolute top-2 left-2 px-3 py-1 rounded-full text-xs font-semibold shadow-lg"
              style={{
                backgroundColor: getDifficultyColor(product.difficulty).bg,
                color: getDifficultyColor(product.difficulty).text,
              }}
            >
              {getDifficultyLabel(product.difficulty)}
            </div>
          )}

          {/* Price overlay bubble */}
          <div
            className={`absolute ${unlistedLabel || adminHidden ? 'bottom-8' : 'bottom-2'} right-2 bg-background/40 backdrop-blur-sm rounded-full px-3 py-1 shadow-md border border-border/50`}
          >
            <span className={`text-xs font-bold ${isFree ? 'text-green-600' : 'text-foreground'}`}>
              {isFree ? 'Free' : formatAmountForDisplay(product.price, product.currency)}
            </span>
          </div>

          {/* Favorite heart button - appears on hover, always visible if favorited */}
          {!hideFavorite && (
            <button
              onClick={handleFavoriteClick}
              className={`absolute top-2 right-2 p-2 rounded-full bg-background/90 backdrop-blur-sm shadow-lg border border-border/50 transition-all duration-200 z-10 ${
                isHovered || favorited ? 'opacity-100 scale-100' : 'opacity-0 scale-95 md:opacity-0'
              } ${isToggling ? 'pointer-events-none opacity-50' : 'hover:scale-110 active:scale-95'} ${
                favorited ? 'text-red-500 opacity-100' : 'text-muted-foreground hover:text-red-500'
              }`}
              aria-label={favorited ? 'Remove from favorites' : 'Add to favorites'}
              type="button"
            >
              <Heart className={`h-5 w-5 transition-all ${favorited ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>

        <CardHeader className="p-4">
          <div className="flex items-start gap-2">
            <CardTitle className="text-sm font-semibold line-clamp-2 flex-1">
              {product.title}
            </CardTitle>
            {averageRating !== null && reviewCount > 0 && (
              <div className="flex items-center gap-1 flex-shrink-0 mt-0.5">
                <Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />
                <span className="text-xs font-medium">{averageRating.toFixed(1)}</span>
              </div>
            )}
          </div>
          {product.profiles && (
            <p className="text-sm text-muted-foreground mt-1">
              {product.profiles.username ? (
                <button
                  onClick={e => {
                    e.stopPropagation();
                    e.preventDefault();
                    if (product.profiles?.username) {
                      router.push(`/marketplace/seller/${product.profiles.username}`);
                    }
                  }}
                  className="hover:text-primary transition-colors underline text-left"
                >
                  @{product.profiles.username}
                </button>
              ) : (
                <>by {product.profiles.full_name || 'Unknown'}</>
              )}
            </p>
          )}
          {/* Badges: one left-aligned row (wraps if needed), all the same size */}
          {(product.profiles?.founding_designer ||
            product.sample_verified ||
            product.sewn_sample) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {product.profiles?.founding_designer && <FoundingDesignerBadge />}
              {product.sample_verified ? (
                <VerifiedSampleBadge className={SMALL_BADGE} />
              ) : (
                product.sewn_sample && (
                  <SewnSampleBadge
                    className={`${SMALL_BADGE} ring-0 border border-emerald-300 dark:border-emerald-700`}
                    craft={product.craft}
                  />
                )
              )}
            </div>
          )}
        </CardHeader>
      </Link>

      <AuthPromptDialog isOpen={showAuthDialog} onClose={() => setShowAuthDialog(false)} />
    </Card>
  );
}
