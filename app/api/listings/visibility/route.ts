import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { awardPointsForListing } from '@/lib/pattern-points';
import { listMissing, missingForPublish } from '@/lib/listing-completeness';

/**
 * POST /api/listings/visibility { productId, active }
 *
 * A designer publishes or hides their own listing. Publishing checks the
 * listing is complete, and the first publish earns the listing points
 * (once per product, enforced by the points ledger).
 *
 * Separate from admin hiding (product_moderation) and listing reviews: those
 * keep a listing hidden even if the designer publishes it here.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const productId = body?.productId;
  const active = body?.active;
  if (typeof productId !== 'string' || typeof active !== 'boolean') {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Please log in.' }, { status: 401 });

  const { data: product } = await supabase
    .from('products')
    .select('id, user_id, is_active, title, description, price, is_free, difficulty, image_url, images, files')
    .eq('id', productId)
    .maybeSingle();
  if (!product || product.user_id !== user.id) {
    return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });
  }

  if (active) {
    const missing = missingForPublish(product);
    if (missing.length > 0) {
      return NextResponse.json(
        { error: `Add ${listMissing(missing)} before publishing.`, missing },
        { status: 422 }
      );
    }
  }

  if (product.is_active !== active) {
    const { error } = await supabase
      .from('products')
      .update({ is_active: active })
      .eq('id', productId)
      .eq('user_id', user.id);
    if (error) {
      console.error('Listing visibility update failed:', error);
      return NextResponse.json({ error: 'Could not update the listing. Please try again.' }, { status: 500 });
    }
  }

  let pointsAwarded = 0;
  if (active) {
    const total = await awardPointsForListing(user.id, productId);
    if (total !== null) pointsAwarded = 1;
  }

  revalidatePath('/');
  return NextResponse.json({ success: true, active, pointsAwarded: pointsAwarded > 0 });
}
