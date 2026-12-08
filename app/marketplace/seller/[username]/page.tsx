import { createClient } from '@/lib/supabase/server';
import { BioText } from '@/components/bio-text';
import { ProfileLinks } from '@/components/profile-links';
import { ProductCard } from '@/components/marketplace/product-card';
import { getProductModeration } from '@/lib/product-moderation';
import { notFound } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { BackButton } from '@/components/back-button';
import Link from 'next/link';
import { Metadata } from 'next';
import { COMPANY_INFO } from '@/lib/company-info';
import { FoundingDesignerBadge } from '@/components/marketplace/founding-designer-badge';

interface SellerPageProps {
  params: Promise<{
    username: string;
  }>;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: SellerPageProps): Promise<Metadata> {
  const { username } = await params;
  const supabase = await createClient();

  // Same lookup as the page: by ID for users without a username, else by username.
  const query = supabase.from('profiles').select('id, full_name, username, avatar_url');
  const { data: profile } = UUID_PATTERN.test(username)
    ? await query.eq('id', username).single()
    : await query.ilike('username', username).single();

  // Calling notFound() here (not just in the page) makes missing sellers
  // return a real 404 status instead of a 200 "soft 404".
  if (!profile) {
    notFound();
  }

  const sellerName = profile.full_name || `@${profile.username}`;
  // Canonicalize to the username URL when there is one (not the ID or a different casing).
  const profileUrl = `${COMPANY_INFO.urls.website}/marketplace/seller/${encodeURIComponent(
    profile.username || profile.id
  )}`;
  
  // Use seller's avatar if available, otherwise fall back to default OG image
  const ogImage = profile.avatar_url 
    ? profile.avatar_url 
    : `${COMPANY_INFO.urls.website}/opengraph-image.png?v=2`;

  return {
    title: `${sellerName} - Seller Profile`,
    description: `Browse patterns by ${sellerName} on ${COMPANY_INFO.name}. Discover unique sewing and crafting patterns from this independent creator.`,
    alternates: {
      canonical: profileUrl,
    },
    openGraph: {
      title: `${sellerName} - Seller Profile | ${COMPANY_INFO.name}`,
      description: `Browse patterns by ${sellerName} on ${COMPANY_INFO.name}. Discover unique sewing and crafting patterns from this independent creator.`,
      url: profileUrl,
      type: 'profile',
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: `${sellerName} - ${COMPANY_INFO.name}`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${sellerName} - Seller Profile`,
      description: `Browse patterns by ${sellerName} on ${COMPANY_INFO.name}.`,
      images: [ogImage],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function SellerPage({ params }: SellerPageProps) {
  const { username } = await params;
  const supabase = await createClient();

  // First, try to find the user by username
  let profile = null;
  let profileError = null;

  // Check if the param is a UUID (for users without username)
  const isUUID = UUID_PATTERN.test(username);

  if (isUUID) {
    // Look up by ID
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, bio, founding_designer')
      .eq('id', username)
      .single();
    profile = data;
    profileError = error;
  } else {
    // Look up by username
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, username, avatar_url, bio, founding_designer')
      .ilike('username', username)
      .single();
    profile = data;
    profileError = error;
  }

  if (profileError || !profile) {
    notFound();
  }

  // Separate query so the page still works before sql/add-profile-links.sql.
  const { data: linkRow } = await supabase.from('profiles').select('links').eq('id', profile.id).maybeSingle();
  const profileLinks = (linkRow as { links?: unknown } | null)?.links ?? [];

  // Fetch products by this seller
  const { data: products, error: productsError } = await supabase
    .from('products')
    .select(
      `
      *,
      profiles:user_id (
        full_name,
        username,
        avatar_url
      )
    `
    )
    .eq('user_id', profile.id)
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  if (productsError) {
    console.error('Error fetching seller products:', productsError);
  }

  const sellerName = profile.full_name || `@${profile.username}`;
  const productCount = products?.length || 0;
  // The shop owner sees a gentle reminder if their photo or bio is missing.
  const {
    data: { user: viewer },
  } = await supabase.auth.getUser();
  const ownerMissing =
    viewer?.id === profile.id
      ? [!profile.avatar_url && 'a profile photo', !profile.bio?.trim() && 'a short bio'].filter(Boolean)
      : [];
  // Admin-only "hidden" markers (empty for everyone else)
  const moderation = await getProductModeration((products ?? []).map((p: any) => p.id));

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <BackButton />

      {/* Seller Profile Header */}
      <Card className="mb-8">
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-6">
            {/* Avatar */}
            <div className="flex-shrink-0">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.full_name || profile.username || 'Seller'}
                  className="w-24 h-24 rounded-full object-cover border-2 border-gray-200"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-rose-300 to-rose-500 flex items-center justify-center text-white text-2xl font-bold border-2 border-gray-200">
                  {(profile.full_name || profile.username || 'U').charAt(0).toUpperCase()}
                </div>
              )}
            </div>

            {/* Seller Info */}
            <div className="flex-1">
              <h1 className="text-3xl sm:text-4xl font-bold mb-2">
                {profile.username ? `@${profile.username}` : sellerName}
              </h1>
              {profile.founding_designer && <FoundingDesignerBadge size="md" className="mb-2" />}
              {profile.full_name && profile.username && (
                <p className="text-muted-foreground text-lg">{profile.full_name}</p>
              )}
              <p className="text-muted-foreground mt-2 mb-4">
                {productCount} {productCount === 1 ? 'product' : 'products'} available
              </p>

              {/* Bio */}
              {profile.bio ? (
                <div className="mt-4">
                  <BioText
                    text={profile.bio}
                    className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap break-words"
                  />
                </div>
              ) : null}
              <ProfileLinks links={profileLinks} className="mt-4" />
              {ownerMissing.length > 0 && (
                <p className="mt-4 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
                  Only you can see this: add {ownerMissing.join(' and ')} so shoppers can get to know
                  you.{' '}
                  <Link href="/dashboard#profile" className="font-medium text-foreground underline underline-offset-4">
                    Edit your profile
                  </Link>
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {products && products.length > 0 ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {products.map((product, index) => (
            <ProductCard
              key={product.id}
              product={product}
              adminHidden={moderation.has(product.id)}
              priority={index < 4}
            />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <h3 className="text-lg font-medium text-muted-foreground mb-2">
              No products available
            </h3>
            <p className="text-sm text-muted-foreground text-center max-w-md">
              This seller hasn't listed any products yet.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
