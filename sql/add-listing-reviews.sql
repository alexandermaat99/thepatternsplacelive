-- Listing reviews: an admin asks a designer to prove a listing is human-made.
--
-- While a review is open (or after it ends in removal) the listing is hidden
-- from shoppers, like an admin hide, but unlike a hide the designer is told
-- why and can upload proof (photos of a sewn sample, work in progress, etc.).
-- An admin approves (listing returns, optional "Verified sample" badge) or
-- removes it.
--
-- Run in the Supabase SQL editor. Safe to run more than once.
-- Requires public.is_admin() and add-product-moderation.sql.

-- 1. Reviews
CREATE TABLE IF NOT EXISTS public.listing_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'awaiting_seller'
    CHECK (status IN ('awaiting_seller', 'submitted', 'approved', 'removed')),
  reason text NOT NULL,
  -- Shown to the designer
  message text NOT NULL,
  requested_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  requested_at timestamptz NOT NULL DEFAULT now(),
  respond_by timestamptz NOT NULL DEFAULT now() + interval '14 days',
  proof_images text[] NOT NULL DEFAULT '{}',
  seller_note text,
  submitted_at timestamptz,
  resolved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  -- Shown to the designer when the review ends
  resolution_note text
);

-- At most one active review per listing.
CREATE UNIQUE INDEX IF NOT EXISTS listing_reviews_one_active
  ON public.listing_reviews (product_id) WHERE status IN ('awaiting_seller', 'submitted');

ALTER TABLE public.listing_reviews ENABLE ROW LEVEL SECURITY;

-- Admins and the listing's designer can read. All writes go through the
-- server (service role) so emails and checks always happen.
DROP POLICY IF EXISTS "Admins and sellers read listing reviews" ON public.listing_reviews;
CREATE POLICY "Admins and sellers read listing reviews" ON public.listing_reviews
  FOR SELECT USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = listing_reviews.product_id AND p.user_id = (select auth.uid())
    )
  );

-- 2. Hidden from shoppers while in review or after removal (in addition to
--    admin hides). Same function the products SELECT policy already uses.
CREATE OR REPLACE FUNCTION public.is_product_hidden(p_product_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.product_moderation WHERE product_id = p_product_id
  ) OR EXISTS (
    SELECT 1 FROM public.listing_reviews
    WHERE product_id = p_product_id AND status IN ('awaiting_seller', 'submitted', 'removed')
  );
$$;

-- 3. "Verified sample" badge, set only by admins when they approve proof.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS sample_verified boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.protect_product_verification()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') AND NOT public.is_admin() THEN
    IF TG_OP = 'INSERT' THEN
      NEW.sample_verified := false;
    ELSE
      NEW.sample_verified := OLD.sample_verified;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_product_verification ON public.products;
CREATE TRIGGER protect_product_verification
  BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_product_verification();

-- Check it worked (should return 1 row each):
-- SELECT column_name FROM information_schema.columns WHERE table_name = 'products' AND column_name = 'sample_verified';
-- SELECT tablename FROM pg_tables WHERE tablename = 'listing_reviews';
