/**
 * Designer discount codes: shared rules for the cart preview, checkout and the
 * designer's code manager. Designers pay for the discount: it lowers the
 * pattern's price, and fees and payout are worked out on what the buyer paid.
 */

export const CODE_PATTERN = /^[A-Z0-9_-]{3,20}$/;
export const MAX_PERCENT_OFF = 90;
/** A discounted pattern never goes below this (same as the lowest list price). */
export const MIN_DISCOUNTED_CENTS = 100;

export interface DiscountCode {
  id: string;
  seller_id: string;
  code: string;
  percent_off: number;
  product_ids: string[] | null;
  expires_at: string | null;
  max_uses: number | null;
  active: boolean;
  created_at?: string;
}

/** "  spring 20 " -> "SPRING20" */
export function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

/** Cents off one pattern, keeping it at $1.00 or more. */
export function discountCentsFor(priceCents: number, percentOff: number): number {
  if (priceCents <= MIN_DISCOUNTED_CENTS) return 0;
  const off = Math.round((priceCents * percentOff) / 100);
  return Math.max(0, Math.min(off, priceCents - MIN_DISCOUNTED_CENTS));
}

/** Why a code can't be used right now (null = usable). */
export function codeUnavailableReason(code: DiscountCode, usesSoFar: number, now = Date.now()) {
  if (!code.active) return 'turned off';
  if (code.expires_at && new Date(code.expires_at).getTime() <= now) return 'expired';
  if (code.max_uses !== null && usesSoFar >= code.max_uses) return 'used up';
  return null;
}

export interface CartPatternLine {
  productId: string;
  sellerId: string;
  priceCents: number;
}

export interface AppliedDiscount {
  productId: string;
  codeId: string;
  code: string;
  percentOff: number;
  discountCents: number;
}

type ServiceClient = {
  from: (table: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
};

/**
 * Apply a code to the patterns in a cart. Each designer's code only discounts
 * that designer's patterns (and only the ones it covers). Different designers
 * can use the same code name; each applies to their own patterns.
 *
 * Needs a service-role client: shoppers can't read discount_codes.
 */
export async function applyDiscountCode(
  service: ServiceClient,
  rawCode: string,
  lines: CartPatternLine[]
): Promise<{ applied: AppliedDiscount[]; reason: string | null }> {
  const code = normalizeCode(rawCode);
  if (!CODE_PATTERN.test(code) || lines.length === 0) {
    return { applied: [], reason: "That code isn't valid." };
  }
  const sellerIds = [...new Set(lines.map(l => l.sellerId))];
  const { data: codes, error } = await service
    .from('discount_codes')
    .select('id, seller_id, code, percent_off, product_ids, expires_at, max_uses, active')
    .eq('code', code)
    .in('seller_id', sellerIds);
  if (error) {
    console.error('Discount code lookup failed:', error.message);
    return { applied: [], reason: "We couldn't check that code. Please try again." };
  }
  const found = (codes ?? []) as DiscountCode[];
  if (found.length === 0) {
    return { applied: [], reason: "That code doesn't match any designer in your cart." };
  }

  // Uses so far: completed orders plus checkouts in progress.
  const limited = found.filter(c => c.max_uses !== null).map(c => c.id);
  const uses = new Map<string, number>();
  if (limited.length > 0) {
    const { data: used } = await service
      .from('orders')
      .select('id, discount_code_id, stripe_session_id')
      .in('discount_code_id', limited)
      .in('status', ['completed', 'pending']);
    // One use per checkout, however many patterns it covered.
    const sessions = new Map<string, Set<string>>();
    for (const o of (used ?? []) as { id: string; discount_code_id: string; stripe_session_id: string | null }[]) {
      const set = sessions.get(o.discount_code_id) ?? new Set<string>();
      set.add(o.stripe_session_id ?? o.id);
      sessions.set(o.discount_code_id, set);
    }
    for (const [id, set] of sessions) uses.set(id, set.size);
  }

  const applied: AppliedDiscount[] = [];
  let lastReason: string | null = null;
  for (const c of found) {
    const why = codeUnavailableReason(c, uses.get(c.id) ?? 0);
    if (why) {
      lastReason = `That code is ${why}.`;
      continue;
    }
    for (const line of lines) {
      if (line.sellerId !== c.seller_id) continue;
      if (c.product_ids && c.product_ids.length > 0 && !c.product_ids.includes(line.productId)) continue;
      const discountCents = discountCentsFor(line.priceCents, c.percent_off);
      if (discountCents <= 0) continue;
      applied.push({
        productId: line.productId,
        codeId: c.id,
        code: c.code,
        percentOff: c.percent_off,
        discountCents,
      });
    }
  }
  if (applied.length === 0) {
    return { applied, reason: lastReason ?? "That code doesn't apply to the patterns in your cart." };
  }
  return { applied, reason: null };
}

export type CodeStatus = 'Live' | 'Off' | 'Ended' | 'Used up';

/** For the designer's list: is the code live right now, and has it ended? */
export function codeStatus(code: DiscountCode, uses: number): { status: CodeStatus; expired: boolean } {
  const expired = !!code.expires_at && new Date(code.expires_at).getTime() <= Date.now();
  const usedUp = code.max_uses !== null && uses >= code.max_uses;
  return { expired, status: !code.active ? 'Off' : expired ? 'Ended' : usedUp ? 'Used up' : 'Live' };
}
