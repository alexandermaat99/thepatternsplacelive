import { createClient } from '@/lib/supabase/server';
import { ProductDetail } from '@/components/marketplace/product-detail';
import { ProductModerationPanel } from '@/components/admin/product-moderation-panel';
import { getProductModeration } from '@/lib/product-moderation';
import { ListingReviewBanner } from '@/components/marketplace/listing-review-banner';
import type { ListingReview } from '@/lib/listing-reviews';
import { getOrderableFabrics } from '@/lib/fabric-catalog';
import { normalizeFabricRequirements } from '@/lib/fabric-requirements';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { isBotUserAgent } from '@/lib/product-view-stats';
import { Metadata } from 'next';
import { COMPANY_INFO } from '@/lib/company-info';
import { ProductStructuredData, BreadcrumbStructuredData } from '@/components/structured-data';
import { UnlistedBanner } from '@/components/marketplace/unlisted-banner';
import { missingForPublish, unlistedLabel } from '@/lib/listing-completeness';

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Who can open a draft or hidden listing: the designer, admins, and people who
 * already bought it (so they can still see their files and leave a review).
 */
async function unlistedAccess(
  supabase: ServerSupabase,
  userId: string | null,
  ownerId: string,
  productId: string
): Promise<'owner' | 'admin' | 'buyer' | null> {
  if (!userId) return null;
  if (userId === ownerId) return 'owner';
  const { data } = await supabase.from('profiles').select('admin').eq('id', userId).maybeSingle();
  if (data?.admin) return 'admin';
  const { data: order } = await supabase
    .from('orders')
    .select('id')
    .eq('product_id', productId)
    .eq('buyer_id', userId)
    .eq('status', 'completed')
    .limit(1)
    .maybeSingle();
  return order ? 'buyer' : null;
}

interface ProductPageProps {
  params: Promise<{
    id: string;
  }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();

  const { data: product } = await supabase
    .from('products')
    .select(
      `
      title,
      description,
      price,
      image_url,
      is_active,
      user_id,
      profiles:user_id (username, full_name),
      product_categories (category:categories (name))
    `
    )
    .eq('id', id)
    .single();

  // Calling notFound() here (not just in the page) makes missing products
  // return a real 404 status instead of a 200 "soft 404".
  if (!product) {
    notFound();
  }

  // Drafts and hidden listings: only the designer (and admins) can open them,
  // and they're never indexed.
  if (!product.is_active) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!(await unlistedAccess(supabase, user?.id ?? null, product.user_id, id))) notFound();
    return { title: `Draft: ${product.title}`, robots: { index: false, follow: false } };
  }

  const categories =
    (product.product_categories as any[])
      ?.map((pc: any) => pc?.category?.name)
      .filter(Boolean)
      .join(', ') || 'Pattern';
  const sellerName =
    (product.profiles as any)?.full_name || (product.profiles as any)?.username || 'Creator';
  const price = `$${Number(product.price).toFixed(2)}`;
  const description = product.description
    ? `${product.description.substring(0, 155)}...`
    : `Buy ${product.title} - ${categories} pattern by ${sellerName} for ${price}. Digital download available instantly.`;

  const imageUrl = product.image_url
    ? product.image_url.startsWith('http')
      ? product.image_url
      : `${COMPANY_INFO.urls.website}${product.image_url}`
    : `${COMPANY_INFO.urls.website}/opengraph-image.png?v=2`;

  return {
    title: product.title,
    description,
    keywords: [
      product.title,
      categories,
      'sewing pattern',
      'digital pattern',
      'PDF pattern',
      'crafting pattern',
      sellerName,
    ],
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
    openGraph: {
      title: `${product.title} | ${COMPANY_INFO.name}`,
      description,
      type: 'website',
      url: `${COMPANY_INFO.urls.website}/marketplace/product/${id}`,
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: product.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: product.title,
      description,
      images: [imageUrl],
    },
    alternates: {
      canonical: `${COMPANY_INFO.urls.website}/marketplace/product/${id}`,
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  // Fetch product and current user in parallel
  const [productResult, userResult] = await Promise.all([
    supabase
      .from('products')
      .select(
        `
        *,
        profiles:user_id (
          full_name,
          username,
          avatar_url,
          founding_designer
        ),
        product_categories (
          category:categories (
            id,
            name,
            slug
          )
        )
      `
      )
      .eq('id', id)
      .single(),
    supabase.auth.getUser(),
  ]);

  const { data: product, error } = productResult;
  const userId = userResult.data.user?.id || null;

  if (error || !product) {
    // Product not found - return 404 with noindex metadata
    // Note: Next.js page components can't return 410 directly
    // The noindex metadata + 404 status is sufficient for search engines
    // Google will eventually remove these from index
    notFound();
  }
  const unlistedRole = product.is_active ? null : await unlistedAccess(supabase, userId, product.user_id, id);
  if (!product.is_active && !unlistedRole) {
    notFound();
  }

  // Record the product view (don't await - fire and forget for performance)
  // Only track if viewer is not the product owner, and not a bot or link preview
  if (userId !== product.user_id && !isBotUserAgent((await headers()).get('user-agent'))) {
    Promise.resolve(
      supabase.rpc('record_product_view', {
        p_product_id: id,
        p_viewer_id: userId,
      })
    ).catch(() => {
      // Silently fail - view tracking shouldn't break the page
    });
  }

  // Admins get the hide/unhide control. Everyone else, including the seller,
  // sees the page exactly as normal.
  let isAdmin = false;
  if (userId) {
    const { data: viewer } = await supabase.from('profiles').select('admin').eq('id', userId).single();
    isAdmin = !!viewer?.admin;
  }
  const moderation = isAdmin ? ((await getProductModeration([id])).get(id) ?? null) : null;
  // Latest review: only the designer and admins can read these (RLS).
  const isOwner = !!userId && userId === product.user_id;
  let review: ListingReview | null = null;
  if (isOwner || isAdmin) {
    const { data } = await supabase
      .from('listing_reviews')
      .select('*')
      .eq('product_id', id)
      .order('requested_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    review = (data as ListingReview | null) ?? null;
  }
  const activeReview = review && (review.status === 'awaiting_seller' || review.status === 'submitted') ? review : null;
  // "Buy fabric for this pattern": only load inventory when the pattern lists yardage.
  const fabricOptions = normalizeFabricRequirements(product.fabric_requirements)
    ? await getOrderableFabrics()
    : [];

  return (
    <>
      {product.is_active && <ProductStructuredData product={product} />}
      <BreadcrumbStructuredData
        items={[
          { name: 'Home', url: '/' },
          { name: 'Marketplace', url: '/marketplace' },
          { name: product.title, url: `/marketplace/product/${id}` },
        ]}
      />
      <div className="container mx-auto px-4 py-4 sm:py-8">
        {isAdmin && <ProductModerationPanel productId={id} hidden={moderation} review={activeReview} />}
        {isOwner && review && userId && <ListingReviewBanner review={review} userId={userId} />}
        {unlistedRole === 'buyer' && (
          <div className="mb-4 rounded-xl border bg-muted/60 p-4 text-sm">
            <p className="font-semibold">This pattern isn&apos;t available to new shoppers right now.</p>
            <p className="text-muted-foreground">
              You bought it, so you can still download your files below and leave a review.
            </p>
          </div>
        )}
        {!product.is_active && unlistedRole !== 'buyer' && (
          <UnlistedBanner
            productId={id}
            isOwner={isOwner}
            label={unlistedLabel(product)}
            missing={missingForPublish(product)}
          />
        )}
        <ProductDetail product={product} fabricOptions={fabricOptions} unavailable={!product.is_active} />
      </div>
    </>
  );
}
