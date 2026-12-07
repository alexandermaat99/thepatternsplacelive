-- Discount codes: designers create codes for their own patterns and pay for
-- the discount (it comes out of the sale price, so their payout is lower).
--
-- Run in the Supabase SQL editor. Safe to run more than once.
-- Requires public.is_admin().

-- 1. Codes
CREATE TABLE IF NOT EXISTS public.discount_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  -- Stored uppercase; shoppers can type it in any case.
  code text NOT NULL CHECK (code ~ '^[A-Z0-9_-]{3,20}$'),
  percent_off integer NOT NULL CHECK (percent_off BETWEEN 1 AND 90),
  -- NULL = all of the designer's patterns
  product_ids uuid[],
  expires_at timestamptz,
  -- NULL = unlimited
  max_uses integer CHECK (max_uses IS NULL OR max_uses > 0),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- A designer can't have two codes with the same name. Different designers can.
CREATE UNIQUE INDEX IF NOT EXISTS discount_codes_seller_code
  ON public.discount_codes (seller_id, code);
CREATE INDEX IF NOT EXISTS discount_codes_code ON public.discount_codes (code);

ALTER TABLE public.discount_codes ENABLE ROW LEVEL SECURITY;

-- Designers manage their own codes; admins can see all. Shoppers never read
-- this table directly (checkout validates codes on the server), so codes
-- can't be listed or guessed in bulk.
DROP POLICY IF EXISTS "Sellers read own discount codes" ON public.discount_codes;
CREATE POLICY "Sellers read own discount codes" ON public.discount_codes
  FOR SELECT USING ((select auth.uid()) = seller_id OR public.is_admin());

DROP POLICY IF EXISTS "Sellers create own discount codes" ON public.discount_codes;
CREATE POLICY "Sellers create own discount codes" ON public.discount_codes
  FOR INSERT WITH CHECK ((select auth.uid()) = seller_id);

DROP POLICY IF EXISTS "Sellers update own discount codes" ON public.discount_codes;
CREATE POLICY "Sellers update own discount codes" ON public.discount_codes
  FOR UPDATE USING ((select auth.uid()) = seller_id) WITH CHECK ((select auth.uid()) = seller_id);

DROP POLICY IF EXISTS "Sellers delete own discount codes" ON public.discount_codes;
CREATE POLICY "Sellers delete own discount codes" ON public.discount_codes
  FOR DELETE USING ((select auth.uid()) = seller_id);

-- 2. Which code an order used, and how much it took off (in dollars).
--    orders.amount stays the price actually paid.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS discount_code_id uuid REFERENCES public.discount_codes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS discount_amount numeric NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS orders_discount_code_id ON public.orders (discount_code_id)
  WHERE discount_code_id IS NOT NULL;

-- Check it worked (should return 1 row each):
-- SELECT tablename FROM pg_tables WHERE tablename = 'discount_codes';
-- SELECT column_name FROM information_schema.columns WHERE table_name = 'orders' AND column_name = 'discount_code_id';
