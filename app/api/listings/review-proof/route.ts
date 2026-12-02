import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { rateLimit, getClientIdentifier, RATE_LIMITS } from '@/lib/security/rate-limit';
import { alertAdmin } from '@/lib/admin-alert';
import { COMPANY_INFO } from '@/lib/company-info';
import { MAX_PROOF_IMAGES } from '@/lib/listing-reviews';

/**
 * POST /api/listings/review-proof  { reviewId, images: string[], note? }
 * The designer uploads proof for a listing in review. Can be resent while the
 * review is open (e.g. to add photos).
 */
export async function POST(request: NextRequest) {
  const limit = rateLimit(`review-proof:${getClientIdentifier(request)}`, RATE_LIMITS.STRICT);
  if (!limit.success) return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const reviewId = typeof body.reviewId === 'string' ? body.reviewId : '';
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 2000) || null : null;
  // Only photos this designer uploaded to our storage.
  const prefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/product-images/${user.id}/`;
  const images = (Array.isArray(body.images) ? body.images : [])
    .filter((u): u is string => typeof u === 'string' && u.startsWith(prefix))
    .slice(0, MAX_PROOF_IMAGES);
  if (images.length === 0) {
    return NextResponse.json({ error: 'Please upload at least one photo.' }, { status: 400 });
  }

  // RLS: the designer can only see reviews of their own listings.
  const { data: review } = await supabase
    .from('listing_reviews')
    .select('id, status, product_id, products(title, user_id)')
    .eq('id', reviewId)
    .maybeSingle();
  const product = review?.products as unknown as { title: string; user_id: string } | null;
  if (!review || !product || product.user_id !== user.id) {
    return NextResponse.json({ error: 'Review not found.' }, { status: 404 });
  }
  if (review.status !== 'awaiting_seller' && review.status !== 'submitted') {
    return NextResponse.json({ error: 'This review is already closed.' }, { status: 409 });
  }

  const { error } = await createServiceRoleClient()
    .from('listing_reviews')
    .update({ status: 'submitted', proof_images: images, seller_note: note, submitted_at: new Date().toISOString() })
    .eq('id', review.id);
  if (error) {
    console.error('Error saving review proof:', error);
    return NextResponse.json({ error: 'Could not send. Please try again.' }, { status: 500 });
  }

  await alertAdmin(
    `Proof submitted: ${product.title}`,
    `The designer sent ${images.length} photo(s) for "${product.title}".${note ? `\n\nTheir note: ${note}` : ''}\n\nReview it: ${COMPANY_INFO.urls.website}/admin/listing-reports`
  );
  return NextResponse.json({ ok: true });
}
