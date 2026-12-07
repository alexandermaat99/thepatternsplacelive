import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import type Stripe from 'stripe';
import { getStripe, formatAmountForStripe } from '@/lib/stripe';
import { createClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { calculateEtsyFees, sellerHasFeeWaiver } from '@/lib/company-info';
import { canReceiveSales } from '@/lib/stripe-connect';
import {
  FABRIC_ORDER_SETTINGS,
  formatCents,
  formatYardsLabel,
  pointsDiscountFor,
  shippingCentsFor,
  spreadDiscount,
  type Fulfillment,
} from '@/lib/fabric-orders';
import { getFabricShippingSettings } from '@/lib/fabric-settings-server';
import { createAndReserveFabricOrder, prepareFabricLines, type FabricLine } from '@/lib/cart-checkout-server';
import { rateLimit, getClientIdentifier, RATE_LIMITS } from '@/lib/security/rate-limit';
import { reportCheckoutFailure } from '@/lib/checkout-failure';
import { browserKind, deviceKind } from '@/lib/browser-kind';
import { applyDiscountCode, type AppliedDiscount } from '@/lib/discount-codes';

type Body = {
  patterns?: { productId?: unknown }[];
  /** Legacy shape from older clients: [{ productId, quantity }] */
  items?: { productId?: unknown }[];
  fabric?: { baseSku?: unknown; yards?: unknown }[];
  fulfillment?: unknown;
  /** Spend pattern points on the fabric (signed-in shoppers only). */
  usePoints?: unknown;
  /** "Buy now" from a product page: on cancel, go back to that page, not the cart. */
  buyNow?: unknown;
  /** A designer's discount code. Applies only to that designer's patterns. */
  discountCode?: unknown;
};

/**
 * POST /api/checkout/cart
 * One checkout for everything in the cart: paid patterns from any number of
 * designers, plus fabric. The platform takes the payment ("separate charges
 * and transfers"); after payment each designer is paid their share by
 * transfer, and fabric revenue stays with the platform.
 */
async function handleCartCheckout(request: NextRequest, fail: (stage: string, error: unknown) => Promise<void>) {
  const limit = rateLimit(getClientIdentifier(request), RATE_LIMITS.STANDARD);
  if (!limit.success) {
    return NextResponse.json({ error: 'Too many requests. Please try again shortly.' }, { status: 429 });
  }

  const body = (await request.json().catch(() => ({}))) as Body;
  const requestedIds = [
    ...new Set(
      [...(body.patterns ?? []), ...(body.items ?? [])]
        .map(p => p.productId)
        .filter((id): id is string => typeof id === 'string')
    ),
  ];
  // A malformed ID (e.g. a stale item saved in the browser's cart) made the
  // product lookup error and every checkout fail. Treat it as unavailable.
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const productIds = requestedIds.filter(id => UUID.test(id));
  const malformedIds = requestedIds.filter(id => !UUID.test(id));
  if (malformedIds.length > 0) {
    return NextResponse.json(
      {
        error: "An item in your cart is no longer available, so we've removed it. Please check out again.",
        unavailableIds: malformedIds,
      },
      { status: 409 }
    );
  }
  const fabricRequested = new Map<string, number>();
  for (const f of body.fabric ?? []) {
    if (typeof f.baseSku !== 'string' || typeof f.yards !== 'number') {
      return NextResponse.json({ error: 'Invalid cart.' }, { status: 400 });
    }
    fabricRequested.set(f.baseSku, (fabricRequested.get(f.baseSku) ?? 0) + f.yards);
  }
  if (productIds.length === 0 && fabricRequested.size === 0) {
    return NextResponse.json({ error: 'Your cart is empty.' }, { status: 400 });
  }

  const hasFabric = fabricRequested.size > 0;
  const fulfillment = body.fulfillment as Fulfillment;
  const shippingSettings = await getFabricShippingSettings();
  if (
    hasFabric &&
    ((fulfillment !== 'ship' && fulfillment !== 'pickup') ||
      (fulfillment === 'ship' && !shippingSettings.shipping.enabled) ||
      (fulfillment === 'pickup' && !shippingSettings.pickup.enabled))
  ) {
    return NextResponse.json({ error: 'Choose shipping or pickup for your fabric.' }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const stripe = getStripe();

  // ---- Patterns: validate, check each designer can be paid, compute fees ----
  type PatternLine = {
    product: { id: string; title: string; description: string | null; price: number; currency: string; image_url: string | null; user_id: string };
    /** What the buyer pays (after any discount code). */
    priceCents: number;
    feeCents: number;
    discount: AppliedDiscount | null;
  };
  const patternLines: PatternLine[] = [];
  if (productIds.length > 0) {
    // User-scoped query: hidden or inactive listings are excluded by RLS.
    const { data: products, error } = await supabase
      .from('products')
      .select('id, title, description, price, currency, image_url, user_id, is_free')
      .in('id', productIds)
      .eq('is_active', true);
    if (error) {
      await fail('loading products', error);
      return NextResponse.json({ error: 'Could not load your cart.' }, { status: 500 });
    }
    const paid = (products ?? []).filter(p => !p.is_free && Number(p.price) > 0);
    if (paid.length !== productIds.length) {
      const available = new Set(paid.map(p => p.id));
      return NextResponse.json(
        {
          error: "Some patterns in your cart are no longer available, so we've removed them. Please check out again.",
          unavailableIds: productIds.filter(id => !available.has(id)),
        },
        { status: 409 }
      );
    }

    const sellerIds = [...new Set(paid.map(p => p.user_id))];
    const { data: sellers } = await createServiceRoleClient()
      .from('profiles')
      .select('id, username, stripe_account_id, completed_sales_count, platform_fee_waived_until')
      .in('id', sellerIds);
    for (const sellerId of sellerIds) {
      const seller = sellers?.find(s => s.id === sellerId);
      let ready = false;
      if (seller?.stripe_account_id) {
        try {
          ready = canReceiveSales(await stripe.accounts.retrieve(seller.stripe_account_id));
        } catch {
          ready = false;
        }
      }
      if (!ready) {
        const titles = paid.filter(p => p.user_id === sellerId).map(p => p.title).join(', ');
        return NextResponse.json(
          { error: `"${titles}" can't be purchased right now because the designer's payouts aren't set up. Please remove it and try again.` },
          { status: 409 }
        );
      }
    }

    const listCents = new Map(
      paid.map(p => [p.id, formatAmountForStripe(Number(p.price), p.currency || 'USD')])
    );
    // Designer discount codes: the designer pays for the discount, so fees and
    // payout are worked out on the discounted price. A code that doesn't apply
    // is simply not used (the cart shows the shopper whether it applies).
    const discounts = new Map<string, AppliedDiscount>();
    if (typeof body.discountCode === 'string' && body.discountCode.trim()) {
      const result = await applyDiscountCode(
        createServiceRoleClient(),
        body.discountCode,
        paid.map(p => ({ productId: p.id, sellerId: p.user_id, priceCents: listCents.get(p.id)! }))
      );
      for (const d of result.applied) discounts.set(d.productId, d);
    }

    for (const product of paid) {
      const seller = sellers!.find(s => s.id === product.user_id)!;
      const discount = discounts.get(product.id) ?? null;
      const priceCents = listCents.get(product.id)! - (discount?.discountCents ?? 0);
      const fees = calculateEtsyFees(priceCents, sellerHasFeeWaiver(seller));
      patternLines.push({
        product: { ...product, price: Number(product.price) },
        priceCents,
        feeCents: fees.totalFee,
        discount,
      });
    }
  }

  // ---- Fabric: reprice, then hold stock ----
  let fabricLines: FabricLine[] = [];
  let fabricOrder: { id: string; order_number: number } | null = null;
  let shippingCents = 0;
  if (hasFabric) {
    const prepared = await prepareFabricLines(fabricRequested);
    if ('error' in prepared) return NextResponse.json(prepared, { status: prepared.status });
    fabricLines = prepared.lines;
    shippingCents = shippingCentsFor(
      shippingSettings,
      fulfillment,
      fabricLines.reduce((s, l) => s + l.lineCents, 0),
      fabricLines.reduce((s, l) => s + l.yards, 0)
    );
    const reserved = await createAndReserveFabricOrder({
      lines: fabricLines,
      fulfillment,
      shippingCents,
      userId: user?.id ?? null,
      email: user?.email ?? null,
    });
    if ('error' in reserved) {
      if (reserved.status >= 500) await fail('reserving fabric', reserved.error);
      return NextResponse.json(reserved, { status: reserved.status });
    }
    fabricOrder = reserved.order;
  }

  const service = createServiceRoleClient();
  const releaseFabric = async () => {
    // Also refunds any points spent on this order.
    if (fabricOrder) {
      await service.rpc('release_fabric_order', { p_order_id: fabricOrder.id, p_status: 'cancelled' });
    }
  };

  // ---- Pattern points: money off the fabric only (designers' earnings untouched) ----
  let fabricDiscounts = fabricLines.map(() => 0);
  let pointsUsed = 0;
  let discountCents = 0;
  if (fabricOrder && user && body.usePoints === true && shippingSettings.points.enabled) {
    const { data: profile } = await service.from('profiles').select('pattern_points').eq('id', user.id).single();
    const fabricSubtotal = fabricLines.reduce((s, l) => s + l.lineCents, 0);
    const discount = pointsDiscountFor(shippingSettings.points, Number(profile?.pattern_points) || 0, fabricSubtotal);
    if (discount.points > 0) {
      const { error } = await service.rpc('apply_fabric_points', {
        p_order_id: fabricOrder.id,
        p_points: discount.points,
        p_discount_cents: discount.discountCents,
      });
      if (error) {
        await releaseFabric();
        console.error('Error applying pattern points:', error.message);
        return NextResponse.json(
          {
            error: error.message.includes('INSUFFICIENT_POINTS')
              ? 'Your points balance changed. Please refresh your cart and try again.'
              : 'Could not apply your pattern points. Please try again.',
          },
          { status: 409 }
        );
      }
      pointsUsed = discount.points;
      discountCents = discount.discountCents;
      fabricDiscounts = spreadDiscount(
        fabricLines.map(l => l.lineCents),
        discount.discountCents
      );
    }
  }

  // ---- Stripe Checkout (platform charge; designers are paid after payment) ----
  const transferGroup = `cart_${randomUUID()}`;
  const origin = request.nextUrl.origin;
  let session: Stripe.Checkout.Session;
  try {
    const params: Stripe.Checkout.SessionCreateParams = {
      mode: 'payment',
      line_items: [
        ...patternLines.map(l => ({
          price_data: {
            currency: (l.product.currency || 'USD').toLowerCase(),
            unit_amount: l.priceCents,
            product_data: {
              name: l.discount ? `${l.product.title} (${l.discount.percentOff}% off with ${l.discount.code})` : l.product.title,
              ...(l.product.description && { description: l.product.description.slice(0, 500) }),
              ...(l.product.image_url?.startsWith('https://') && { images: [l.product.image_url] }),
              tax_code: 'txcd_10301000', // digital goods
            },
          },
          quantity: 1,
        })),
        ...fabricLines.map((l, i) => ({
          price_data: {
            currency: 'usd',
            unit_amount: l.lineCents - fabricDiscounts[i],
            product_data: {
              name: `${l.name} (${formatYardsLabel(l.yards)} of fabric)`,
              description:
                `Fabric, SKU ${l.baseSku}, cut as one continuous piece` +
                (fabricDiscounts[i] > 0
                  ? `. Includes ${formatCents(fabricDiscounts[i])} off with pattern points`
                  : ''),
              ...(l.image && { images: [l.image] }),
              tax_code: FABRIC_ORDER_SETTINGS.stripeTaxCode,
            },
          },
          quantity: 1,
        })),
      ],
      automatic_tax: { enabled: true },
      customer_email: user?.email || undefined,
      expires_at: Math.floor(Date.now() / 1000) + FABRIC_ORDER_SETTINGS.holdMinutes * 60,
      success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url:
        body.buyNow === true && patternLines.length === 1 && !fabricOrder
          ? `${origin}/marketplace/product/${patternLines[0].product.id}`
          : `${origin}/cart${fabricOrder ? `?canceled=${fabricOrder.id}` : ''}`,
      metadata: {
        type: 'cart',
        transfer_group: transferGroup,
        ...(fabricOrder && { fabric_order_id: fabricOrder.id }),
        ...(pointsUsed > 0 && { points_used: String(pointsUsed), points_discount_cents: String(discountCents) }),
        ...(patternLines.some(l => l.discount) && {
          discount_code: patternLines.find(l => l.discount)!.discount!.code,
        }),
        ...(user?.id && { buyerId: user.id }),
        // Where the shopper is paying from, to spot drop-off in in-app browsers.
        browser: browserKind(request.headers.get('user-agent')),
        device: deviceKind(request.headers.get('user-agent')),
        ...(user?.email && { buyerEmail: user.email }),
      },
      payment_intent_data: {
        transfer_group: transferGroup,
        ...(fabricOrder && { description: `Includes fabric order #${fabricOrder.order_number}` }),
      },
    };
    if (hasFabric) {
      params.phone_number_collection = { enabled: true };
      if (fulfillment === 'ship') {
        params.shipping_address_collection = { allowed_countries: ['US'] };
        params.shipping_options = [
          {
            shipping_rate_data: {
              type: 'fixed_amount',
              fixed_amount: { amount: shippingCents, currency: 'usd' },
              display_name: shippingCents === 0 ? 'Free shipping' : 'Standard shipping (fabric)',
            },
          },
        ];
      } else {
        params.custom_text = {
          submit: {
            message: `Fabric: local pickup in ${shippingSettings.pickup.area}. ${shippingSettings.pickup.instructions}`,
          },
        };
      }
    }
    session = await stripe.checkout.sessions.create(params);
  } catch (error) {
    console.error('Error creating cart checkout session:', error);
    await fail('creating Stripe checkout session', error);
    await releaseFabric();
    return NextResponse.json({ error: 'Could not start checkout. Please try again.' }, { status: 500 });
  }

  // ---- Record what was bought (pending until paid) ----
  if (fabricOrder) {
    await service.from('fabric_orders').update({ stripe_session_id: session.id }).eq('id', fabricOrder.id);
  }
  if (patternLines.length > 0) {
    // orders_buyer_check requires buyer_id or buyer_email. A guest has neither
    // until Stripe collects their email, so hold the row with a placeholder
    // (.invalid never delivers); the webhook swaps in the real email on payment.
    const pendingBuyerEmail = user?.email ?? `guest+${session.id}@pending.invalid`;
    const { error } = await service.from('orders').insert(
      patternLines.map(l => ({
        product_id: l.product.id,
        seller_id: l.product.user_id,
        buyer_id: user?.id ?? null,
        buyer_email: pendingBuyerEmail,
        stripe_session_id: session.id,
        status: 'pending',
        amount: l.priceCents / 100,
        total_amount: l.priceCents / 100,
        currency: l.product.currency || 'USD',
        platform_fee: l.feeCents / 100,
        stripe_fee: 0,
        net_amount: (l.priceCents - l.feeCents) / 100,
        // Only sent when a code was used, so checkout keeps working before
        // sql/add-discount-codes.sql has been run.
        ...(l.discount && {
          discount_code_id: l.discount.codeId,
          discount_amount: l.discount.discountCents / 100,
        }),
      }))
    );
    if (error) {
      console.error('Error recording cart orders:', error);
      await fail('recording orders', error);
      await stripe.checkout.sessions.expire(session.id).catch(() => {});
      await releaseFabric();
      return NextResponse.json({ error: 'Could not start checkout. Please try again.' }, { status: 500 });
    }
  }

  return NextResponse.json({
    url: session.url,
    ...(pointsUsed > 0 && { pointsUsed, discountCents }),
    ...(fabricOrder && { fabricOrderId: fabricOrder.id, expiresAt: (session.expires_at ?? 0) * 1000 }),
  });
}

export async function POST(request: NextRequest) {
  const raw = (await request.clone().json().catch(() => ({}))) as Body;
  const fail = async (stage: string, error: unknown) => {
    const supabase = await createClient().catch(() => null);
    const signedIn = !!(supabase && (await supabase.auth.getUser().catch(() => null))?.data?.user);
    await reportCheckoutFailure({
      stage,
      error,
      userAgent: request.headers.get('user-agent'),
      signedIn,
      patternIds: [...(raw.patterns ?? []), ...(raw.items ?? [])].map(p => String(p.productId)).slice(0, 20),
      fabric: (raw.fabric ?? []).slice(0, 20).map(f => ({ baseSku: String(f.baseSku), yards: Number(f.yards) })),
    }).catch(() => {});
  };
  try {
    return await handleCartCheckout(request, fail);
  } catch (error) {
    console.error('Unexpected cart checkout error:', error);
    await fail('unexpected error', error);
    return NextResponse.json({ error: 'Could not start checkout. Please try again.' }, { status: 500 });
  }
}
