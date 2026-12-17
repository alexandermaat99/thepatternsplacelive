'use client';

import { useState, useEffect } from 'react';
import { useCart } from '@/contexts/cart-context';
import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatAmountForDisplay } from '@/lib/utils-client';
import { ShoppingCart, Trash2, ArrowLeft, Lock, Award, Download } from 'lucide-react';
import Image from '@/components/safe-image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { RemoveCartItemDialog } from '@/components/remove-cart-item-dialog';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { CheckoutAuthModal } from '@/components/checkout-auth-modal';
import { PATTERN_POINTS } from '@/lib/pattern-points';
import { useFabricCart } from '@/hooks/useFabricCart';
import {
  cancelPendingCheckout,
  clearPendingCheckout,
  getPendingCheckout,
  savePendingCheckout,
  type PendingCheckout,
} from '@/lib/pending-checkout';
import { FabricCartSection } from '@/components/fabric/fabric-cart-section';
import { formatCents, pointsDiscountFor, shippingCentsFor, type Fulfillment } from '@/lib/fabric-orders';
import { Switch } from '@/components/ui/switch';
import { CartDiscountCode, type CartDiscount } from '@/components/cart-discount-code';
import { InAppBrowserTip } from '@/components/in-app-browser-tip';
import { useFabricShippingSettings } from '@/hooks/useFabricShippingSettings';

export default function CartPage() {
  const { state, removeItem, clearCart: clearPatterns } = useCart();
  const fabric = useFabricCart();
  const shippingSettings = useFabricShippingSettings();
  const [fulfillment, setFulfillment] = useState<Fulfillment>('ship');
  // If an admin turned shipping (or pickup) off, switch to the other option.
  useEffect(() => {
    if (fulfillment === 'ship' && !shippingSettings.shipping.enabled) setFulfillment('pickup');
    if (fulfillment === 'pickup' && !shippingSettings.pickup.enabled) setFulfillment('ship');
  }, [shippingSettings, fulfillment]);
  const clearCart = () => {
    clearPatterns();
    fabric.clear();
  };
  const fabricSubtotalCents = fabric.items.reduce(
    (sum, i) => sum + Math.round(i.pricePerYard * i.yards * 100),
    0
  );
  const fabricShippingCents =
    fabric.items.length > 0
      ? shippingCentsFor(shippingSettings, fulfillment, fabricSubtotalCents, fabric.totalYards)
      : 0;
  const totalItemCount = state.items.length + fabric.items.length;
  const paidPatterns = state.items.filter(item => !item.is_free && item.price > 0);
  const paidPatternCount = paidPatterns.length;
  const freePatternCount = state.items.length - paidPatternCount;
  const patternSubtotalCents = paidPatterns.reduce((sum, item) => sum + Math.round(item.price * 100), 0);

  // A checkout that is still holding fabric (shopper came back without paying).
  const [pendingCheckout, setPendingCheckout] = useState<PendingCheckout | null>(null);

  useEffect(() => {
    // Back via Stripe's "back" link: release the held fabric right away.
    const canceled = new URLSearchParams(window.location.search).get('canceled');
    if (canceled) {
      cancelPendingCheckout({ fabricOrderId: canceled, url: '', expiresAt: 0 });
      window.history.replaceState(null, '', '/cart');
      return;
    }
    // Back via the browser's back button: offer to resume or cancel.
    setPendingCheckout(getPendingCheckout());
  }, []);
  const { user, profile, loading: authLoading, refreshProfile } = useAuth();
  // Pattern points: money off the fabric (estimate; the server recomputes at checkout).
  const [usePoints, setUsePoints] = useState(false);
  useEffect(() => {
    // Points are awarded server-side after purchases; make sure the balance is current.
    if (user?.id) refreshProfile().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);
  const pointsBalance = Number(profile?.pattern_points) || 0;
  const pointsOffer =
    user && fabric.items.length > 0
      ? pointsDiscountFor(shippingSettings.points, pointsBalance, fabricSubtotalCents)
      : { points: 0, discountCents: 0 };
  const pointsDiscountCents = usePoints ? pointsOffer.discountCents : 0;
  // Designer discount code: patterns only (estimate; checkout recomputes).
  const [codeDiscount, setCodeDiscount] = useState<CartDiscount | null>(null);
  const codeDiscountCents = codeDiscount?.totalCents ?? 0;
  const grandTotalCents =
    patternSubtotalCents -
    codeDiscountCents +
    fabricSubtotalCents -
    pointsDiscountCents +
    fabricShippingCents;
  const router = useRouter();
  const [itemToRemove, setItemToRemove] = useState<{
    id: string;
    title: string;
    kind?: 'pattern' | 'fabric';
  } | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showCheckoutAuthModal, setShowCheckoutAuthModal] = useState(false);

  const proceedToStripeCheckout = async () => {
    if (totalItemCount === 0) return;

    setIsProcessing(true);

    try {
      // Separate free and paid products
      const freeProducts = state.items.filter(item => item.is_free || item.price === 0);
      const paidProducts = state.items.filter(item => !item.is_free && item.price > 0);

      // Process free products first (if any)
      if (freeProducts.length > 0 && user) {
        for (const product of freeProducts) {
          try {
            const response = await fetch('/api/checkout/free', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ productId: product.id }),
            });

            if (response.ok) {
              // Remove from cart after successful download
              removeItem(product.id);
            } else {
              const error = await response.json();
              console.error(`Failed to download free product ${product.title}:`, error);
            }
          } catch (error) {
            console.error(`Error downloading free product ${product.title}:`, error);
          }
        }
      }

      // Paid patterns (any designers) and fabric go through one checkout
      if (paidProducts.length > 0 || fabric.items.length > 0) {
        // Starting over replaces any earlier checkout: release its fabric hold first.
        await cancelPendingCheckout();
        setPendingCheckout(null);
        const response = await fetch('/api/checkout/cart', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            patterns: paidProducts.map(item => ({ productId: item.id })),
            fabric: fabric.items.map(i => ({ baseSku: i.baseSku, yards: i.yards })),
            fulfillment,
            usePoints: usePoints && pointsOffer.points > 0,
            discountCode: codeDiscount?.code,
          }),
        });

        if (!response.ok) {
          const error = await response.json().catch(() => ({}));
          // Remove patterns that can't be bought anymore so the next try works.
          if (Array.isArray(error.unavailableIds)) {
            for (const id of error.unavailableIds) removeItem(id);
          }
          throw new Error(error.error || 'Failed to create checkout session');
        }

        const { url, fabricOrderId, expiresAt } = await response.json();
        if (url && fabricOrderId) savePendingCheckout({ fabricOrderId, url, expiresAt });

        if (url) {
          // Redirect to Stripe Checkout
          window.location.href = url;
        } else {
          throw new Error('No checkout URL received');
        }
      } else {
        // Only free products, show success message
        alert('Free patterns downloaded! Check your email for the files.');
        setIsProcessing(false);
        router.push('/marketplace');
      }
    } catch (error) {
      console.error('Checkout error:', error);
      alert(error instanceof Error ? error.message : 'Checkout failed. Please try again.');
      setIsProcessing(false);
    }
  };

  const handleCheckout = () => {
    if (totalItemCount === 0) return;

    // Wait for auth to finish loading
    if (authLoading) return;

    // Check if there are free products
    const hasFreeProducts = state.items.some(item => item.is_free || item.price === 0);
    const hasPaidProducts =
      state.items.some(item => !item.is_free && item.price > 0) || fabric.items.length > 0;

    // If there are free products and user is not authenticated, require login
    if (hasFreeProducts && !user) {
      setShowCheckoutAuthModal(true);
      return;
    }

    // If there are paid products and user is not authenticated, show auth modal
    if (hasPaidProducts && !user) {
      setShowCheckoutAuthModal(true);
      return;
    }

    // User is authenticated (or guest checkout for paid), proceed
    proceedToStripeCheckout();
  };

  const handleGuestCheckout = () => {
    setShowCheckoutAuthModal(false);
    // Free patterns are delivered to an account, so guests can only buy paid items.
    const hasFreeProducts = state.items.some(item => item.is_free || item.price === 0);
    const hasPaidProducts =
      state.items.some(item => !item.is_free && item.price > 0) || fabric.items.length > 0;
    if (hasFreeProducts) {
      alert(
        hasPaidProducts
          ? 'Free patterns need an account, so they will stay in your cart. Continuing to checkout for your other items.'
          : 'Free patterns need an account. Please sign in to download them.'
      );
      if (!hasPaidProducts) return;
    }
    proceedToStripeCheckout();
  };

  const handleLoginSuccess = () => {
    setShowCheckoutAuthModal(false);
    // After login, proceed to checkout
    proceedToStripeCheckout();
  };

  const handleRemoveClick = (item: { id: string; title: string; kind?: 'pattern' | 'fabric' }) => {
    setItemToRemove(item);
    setIsDialogOpen(true);
  };

  const handleConfirmRemove = () => {
    if (itemToRemove) {
      if (itemToRemove.kind === 'fabric') fabric.remove(itemToRemove.id);
      else removeItem(itemToRemove.id);
    }
  };

  if (totalItemCount === 0) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="mb-6">
          <Button variant="ghost" onClick={() => router.back()} className="flex items-center gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
        </div>

        <Card>
          <CardContent className="text-center py-12">
            <ShoppingCart className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium text-muted-foreground mb-2">Your cart is empty</h3>
            <p className="text-muted-foreground mb-4">Add some patterns or fabric to get started!</p>
            <div className="flex justify-center gap-3">
              <Link href="/marketplace">
                <Button>Browse patterns</Button>
              </Link>
              <Link href="/fabric">
                <Button variant="outline">Shop fabric</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="mb-6 flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <ShoppingCart className="h-8 w-8" />
            Shopping Cart
          </h1>
          <p className="text-muted-foreground">
            {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'} in your cart
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            if (window.confirm('Remove everything from your cart?')) clearCart();
          }}
          className="hidden sm:flex text-red-600 hover:text-red-700"
        >
          Clear Cart
        </Button>
      </div>

      {pendingCheckout && (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          <p className="flex-1">
            <strong>You have a checkout in progress.</strong> Your fabric is held for you until{' '}
            {new Date(pendingCheckout.expiresAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.
          </p>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => (window.location.href = pendingCheckout.url)}>
              Return to checkout
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await cancelPendingCheckout(pendingCheckout);
                setPendingCheckout(null);
              }}
            >
              Cancel it
            </Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Cart Items */}
        <div className="lg:col-span-2 space-y-4">
          {state.items.map(item => (
            <Card key={item.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex gap-4">
                  {/* Clickable Product Area */}
                  <Link
                    href={`/marketplace/product/${item.id}?from=cart`}
                    className="flex gap-4 flex-1 min-w-0 cursor-pointer"
                  >
                    {/* Product Image */}
                    <div className="w-20 h-20 relative flex-shrink-0">
                      {item.image_url ? (
                        <Image
                          src={item.image_url}
                          alt={item.title}
                          fill
                          sizes="80px"
                          className="object-cover rounded-lg"
                        />
                      ) : (
                        <div className="w-full h-full bg-muted rounded-lg flex items-center justify-center">
                          <span className="text-muted-foreground text-xs">No image</span>
                        </div>
                      )}
                    </div>

                    {/* Product Info */}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-lg truncate">{item.title}</h3>
                      <p className="text-muted-foreground text-sm mb-2">{item.category}</p>
                      <p className="text-lg font-bold text-primary">
                        {item.is_free || item.price === 0 ? (
                          <span className="text-green-600">Free</span>
                        ) : (
                          formatAmountForDisplay(item.price, item.currency)
                        )}
                      </p>
                    </div>
                  </Link>

                  {/* Remove Button */}
                  <div className="flex items-center">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={e => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleRemoveClick({ id: item.id, title: item.title });
                      }}
                      className="text-red-600 hover:text-red-700 h-8 w-8 p-0"
                      aria-label={`Remove ${item.title} from cart`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          <FabricCartSection
            fulfillment={fulfillment}
            onFulfillmentChange={setFulfillment}
            shippingSettings={shippingSettings}
            onRemoveRequest={(baseSku, name) => handleRemoveClick({ id: baseSku, title: name, kind: 'fabric' })}
          />
        </div>

        {/* Order Summary */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>Order Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                {paidPatternCount > 0 && (
                  <div className="flex justify-between">
                    <span>
                      Patterns ({paidPatternCount})
                    </span>
                    <span className="font-medium">{formatCents(patternSubtotalCents)}</span>
                  </div>
                )}
                {codeDiscountCents > 0 && (
                  <div className="flex justify-between text-green-700 dark:text-green-400">
                    <span>Discount ({codeDiscount?.code})</span>
                    <span className="font-medium">-{formatCents(codeDiscountCents)}</span>
                  </div>
                )}
                {freePatternCount > 0 && (
                  <div className="flex justify-between text-green-600">
                    <span>Free patterns ({freePatternCount})</span>
                    <span className="font-medium">Free</span>
                  </div>
                )}
                {fabric.items.length > 0 && (
                  <>
                    <div className="flex justify-between">
                      <span>Fabric ({fabric.items.length})</span>
                      <span className="font-medium">{formatCents(fabricSubtotalCents)}</span>
                    </div>
                    {pointsDiscountCents > 0 && (
                      <div className="flex justify-between text-green-700 dark:text-green-400">
                        <span>Pattern points ({pointsOffer.points} pts)</span>
                        <span className="font-medium">-{formatCents(pointsDiscountCents)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>{fulfillment === 'ship' ? 'Fabric shipping' : 'Fabric pickup'}</span>
                      <span className="font-medium">
                        {fabricShippingCents === 0 ? 'Free' : formatCents(fabricShippingCents)}
                      </span>
                    </div>
                  </>
                )}
                {(paidPatternCount > 0 || fabric.items.length > 0) && (
                  <div className="flex justify-between text-muted-foreground text-sm">
                    <span>Tax</span>
                    <span>Calculated at checkout</span>
                  </div>
                )}
              </div>

              <div className="border-t pt-4">
                <div className="flex justify-between text-lg font-bold">
                  <span>Total</span>
                  <span>{grandTotalCents > 0 ? formatCents(grandTotalCents) : 'Free'}</span>
                </div>
              </div>

              <CartDiscountCode
                productIds={state.items.filter(i => !i.is_free && i.price > 0).map(i => i.id)}
                onChange={setCodeDiscount}
              />

              {pointsOffer.points > 0 && (
                <label className="flex items-start gap-3 rounded-lg border p-3 cursor-pointer">
                  <Switch
                    checked={usePoints}
                    onCheckedChange={setUsePoints}
                    aria-label="Use pattern points on fabric"
                    className="mt-0.5"
                  />
                  <span className="text-sm">
                    <strong>Use {pointsOffer.points} pattern points</strong> for{' '}
                    {formatCents(pointsOffer.discountCents)} off your fabric
                    <span className="block text-xs text-muted-foreground">
                      You have {pointsBalance} points. Points apply to fabric only
                      {shippingSettings.points.maxPercentOfFabric < 100
                        ? `, up to ${shippingSettings.points.maxPercentOfFabric}% of the fabric price`
                        : ''}
                      . If you don&apos;t finish checkout, they come back.
                    </span>
                  </span>
                </label>
              )}

              {user && (
                <div className="p-3 bg-brand-soft dark:bg-rose-950/20 border border-brand-line dark:border-rose-800 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-brand-ink dark:text-rose-400 shrink-0" />
                    <p className="text-sm text-brand-deep dark:text-rose-200">
                      <strong>
                        Earn {PATTERN_POINTS.BUY_PRODUCT * (state.items.length + (fabric.items.length > 0 ? 1 : 0))} Pattern Points
                      </strong>{' '}
                      ({PATTERN_POINTS.BUY_PRODUCT} per pattern{fabric.items.length > 0 ? ', plus the fabric order' : ''}) when you complete this purchase!
                    </p>
                  </div>
                </div>
              )}

              <Button onClick={handleCheckout} className="w-full" size="lg" disabled={isProcessing}>
                {isProcessing ? (
                  <>
                    <LoadingSpinner size="sm" text="" />
                    Processing...
                  </>
                ) : paidPatternCount > 0 || fabric.items.length > 0 ? (
                  <>
                    <Lock className="h-4 w-4 mr-2" />
                    Proceed to Checkout
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4 mr-2" />
                    Download Free Patterns
                  </>
                )}
              </Button>

              {(paidPatternCount > 0 || fabric.items.length > 0) && <InAppBrowserTip />}

              <Link href="/marketplace" className="block">
                <Button variant="outline" className="w-full">
                  Continue Shopping
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>

      <RemoveCartItemDialog
        item={itemToRemove}
        isOpen={isDialogOpen}
        onClose={() => {
          setIsDialogOpen(false);
          setItemToRemove(null);
        }}
        onConfirm={handleConfirmRemove}
      />

      <CheckoutAuthModal
        isOpen={showCheckoutAuthModal}
        onClose={() => setShowCheckoutAuthModal(false)}
        onGuestCheckout={handleGuestCheckout}
        onLoginSuccess={handleLoginSuccess}
      />
    </div>
  );
}
