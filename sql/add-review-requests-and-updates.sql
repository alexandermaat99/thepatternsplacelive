-- Review request emails and "updated version" emails to buyers.
--
-- Run in the Supabase SQL editor. Safe to run more than once.
-- Requires public.is_admin().

-- 1. When we asked the buyer of an order for a review (one email per order).
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS review_request_sent_at timestamptz;

-- 2. People who don't want review/update emails (by email, so guests can opt out too).
CREATE TABLE IF NOT EXISTS public.email_opt_outs (
  email text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.email_opt_outs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read email opt-outs" ON public.email_opt_outs;
CREATE POLICY "Admins read email opt-outs" ON public.email_opt_outs
  FOR SELECT USING (public.is_admin());

-- 3. A designer's "let my buyers know there's an updated version" notices.
--    Sent right away if the listing is live, otherwise when it's live again.
CREATE TABLE IF NOT EXISTS public.pattern_update_notices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  note text CHECK (note IS NULL OR length(note) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  sent_count integer
);
CREATE INDEX IF NOT EXISTS pattern_update_notices_pending
  ON public.pattern_update_notices (created_at) WHERE sent_at IS NULL;
ALTER TABLE public.pattern_update_notices ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Sellers and admins read update notices" ON public.pattern_update_notices;
CREATE POLICY "Sellers and admins read update notices" ON public.pattern_update_notices
  FOR SELECT USING ((select auth.uid()) = seller_id OR public.is_admin());
-- Writes go through the server (service role) so emails and checks always happen.

-- Check it worked (should return 1 row each):
-- SELECT column_name FROM information_schema.columns WHERE table_name = 'orders' AND column_name = 'review_request_sent_at';
-- SELECT tablename FROM pg_tables WHERE tablename IN ('email_opt_outs', 'pattern_update_notices');
