import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserWithProfileServer } from '@/lib/auth-helpers-server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { emailReviewRequested } from '@/lib/listing-review-emails';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/admin/listing-reviews  { productId, reason, message }
 * Admin only. Puts a listing "in review": hidden from shoppers, and the
 * designer is emailed and asked to upload proof.
 */
export async function POST(request: NextRequest) {
  const auth = await getCurrentUserWithProfileServer();
  if (!auth?.user || !auth.profile?.admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const productId = typeof body.productId === 'string' ? body.productId : '';
  const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 200) : '';
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';
  if (!UUID.test(productId) || !reason || !message) {
    return NextResponse.json({ error: 'Choose a reason and write a message for the designer.' }, { status: 400 });
  }

  const service = createServiceRoleClient();
  const { data: product } = await service.from('products').select('id, title, user_id').eq('id', productId).single();
  if (!product) return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });

  const { error } = await service.from('listing_reviews').insert({
    product_id: productId,
    reason,
    message,
    requested_by: auth.user.id,
  });
  if (error) {
    if (error.code === '23505') {
      return NextResponse.json({ error: 'This listing is already in review.' }, { status: 409 });
    }
    console.error('Error starting listing review:', error);
    return NextResponse.json({ error: 'Could not start the review.' }, { status: 500 });
  }

  // Close any open reports/flags on this listing: they're being handled by the review.
  await service
    .from('listing_flags')
    .update({ resolved_at: new Date().toISOString(), resolved_by: auth.user.id, resolution: 'review_requested' })
    .eq('product_id', productId)
    .is('resolved_at', null);

  await emailReviewRequested({ sellerId: product.user_id, productId, title: product.title, message });
  return NextResponse.json({ ok: true });
}
