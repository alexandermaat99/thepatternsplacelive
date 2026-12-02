import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserWithProfileServer } from '@/lib/auth-helpers-server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { emailReviewApproved, emailReviewRemoved } from '@/lib/listing-review-emails';

/**
 * POST /api/admin/listing-reviews/:id  { action: 'approve' | 'remove', verified?, note? }
 * Admin only. Approve puts the listing back (optionally with a "Verified
 * sample" badge); remove keeps it off the marketplace. The designer is emailed.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getCurrentUserWithProfileServer();
  if (!auth?.user || !auth.profile?.admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const action = body.action;
  const verified = body.verified === true;
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 2000) || null : null;
  if (action !== 'approve' && action !== 'remove') {
    return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
  }

  const service = createServiceRoleClient();
  const { data: review } = await service
    .from('listing_reviews')
    .select('id, status, product_id, products(title, user_id)')
    .eq('id', id)
    .single();
  const product = review?.products as unknown as { title: string; user_id: string } | null;
  if (!review || !product) return NextResponse.json({ error: 'Review not found.' }, { status: 404 });
  if (review.status !== 'awaiting_seller' && review.status !== 'submitted') {
    return NextResponse.json({ error: 'This review is already closed.' }, { status: 409 });
  }

  const { error } = await service
    .from('listing_reviews')
    .update({
      status: action === 'approve' ? 'approved' : 'removed',
      resolved_by: auth.user.id,
      resolved_at: new Date().toISOString(),
      resolution_note: note,
    })
    .eq('id', id);
  if (error) {
    console.error('Error resolving listing review:', error);
    return NextResponse.json({ error: 'Could not save.' }, { status: 500 });
  }

  if (action === 'approve') {
    if (verified) await service.from('products').update({ sample_verified: true }).eq('id', review.product_id);
    await emailReviewApproved({ sellerId: product.user_id, productId: review.product_id, title: product.title, verified, note });
  } else {
    await emailReviewRemoved({ sellerId: product.user_id, title: product.title, note });
  }
  return NextResponse.json({ ok: true });
}
