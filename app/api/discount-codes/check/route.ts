import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { formatAmountForStripe } from '@/lib/stripe';
import { applyDiscountCode, normalizeCode } from '@/lib/discount-codes';
import { rateLimit, getClientIdentifier, RATE_LIMITS } from '@/lib/security/rate-limit';

/**
 * POST /api/discount-codes/check { code, productIds }
 * Shows the shopper what a code takes off the patterns in their cart. Checkout
 * re-checks everything, so this is only a preview.
 */
export async function POST(request: NextRequest) {
  const limit = rateLimit(`discount:${getClientIdentifier(request)}`, RATE_LIMITS.STANDARD);
  if (!limit.success) {
    return NextResponse.json({ error: 'Too many tries. Please wait a minute.' }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const productIds: string[] = Array.isArray(body?.productIds)
    ? body.productIds.filter((id: unknown): id is string => typeof id === 'string' && UUID.test(id)).slice(0, 50)
    : [];
  if (typeof body?.code !== 'string' || !body.code.trim()) {
    return NextResponse.json({ error: 'Enter a code.' }, { status: 400 });
  }
  if (productIds.length === 0) {
    return NextResponse.json({ error: 'Add a pattern to your cart first.' }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: products } = await supabase
    .from('products')
    .select('id, price, currency, user_id, is_free')
    .in('id', productIds)
    .eq('is_active', true);
  const paid = (products ?? []).filter(p => !p.is_free && Number(p.price) > 0);

  const result = await applyDiscountCode(
    createServiceRoleClient(),
    body.code,
    paid.map(p => ({
      productId: p.id,
      sellerId: p.user_id,
      priceCents: formatAmountForStripe(Number(p.price), p.currency || 'USD'),
    }))
  );
  if (result.applied.length === 0) {
    return NextResponse.json({ error: result.reason ?? "That code doesn't apply." }, { status: 404 });
  }
  return NextResponse.json({
    code: normalizeCode(body.code),
    discounts: result.applied.map(d => ({
      productId: d.productId,
      percentOff: d.percentOff,
      discountCents: d.discountCents,
    })),
    totalCents: result.applied.reduce((s, d) => s + d.discountCents, 0),
  });
}
