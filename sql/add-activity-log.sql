-- Activity log for admins: checkouts, sales, new listings, publishing/hiding,
-- admin hides and new accounts. Filled by triggers, so it catches every path
-- (Hide button, Edit Product, checkout, admin tools, Supabase dashboard).
--
-- Run in the Supabase SQL editor. Safe to run more than once.
-- Requires public.is_admin().

-- 1. Log table (admins can read; nobody writes directly)
CREATE TABLE IF NOT EXISTS public.activity_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  kind text NOT NULL,
  -- Who did it, when known (the signed-in user; NULL for server/webhook actions)
  actor_id uuid,
  product_id uuid,
  seller_id uuid,
  order_id uuid,
  -- Snapshot (title, amount, ...) so the entry still reads right after deletes
  details jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS activity_log_created_at ON public.activity_log (created_at DESC);
CREATE INDEX IF NOT EXISTS activity_log_kind ON public.activity_log (kind, created_at DESC);

ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read activity log" ON public.activity_log;
CREATE POLICY "Admins read activity log" ON public.activity_log
  FOR SELECT USING (public.is_admin());

-- 2. Listings: created (draft or published), published, hidden, deleted
CREATE OR REPLACE FUNCTION public.log_product_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.activity_log (kind, actor_id, product_id, seller_id, details)
    VALUES (
      CASE WHEN NEW.is_active THEN 'listing_published' ELSE 'listing_draft' END,
      auth.uid(), NEW.id, NEW.user_id,
      jsonb_build_object('title', NEW.title, 'price', NEW.price, 'new', true)
    );
  ELSIF TG_OP = 'UPDATE' AND NEW.is_active IS DISTINCT FROM OLD.is_active THEN
    INSERT INTO public.activity_log (kind, actor_id, product_id, seller_id, details)
    VALUES (
      CASE WHEN NEW.is_active THEN 'listing_published' ELSE 'listing_hidden' END,
      auth.uid(), NEW.id, NEW.user_id,
      jsonb_build_object('title', NEW.title, 'price', NEW.price)
    );
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.activity_log (kind, actor_id, seller_id, details)
    VALUES ('listing_deleted', auth.uid(), OLD.user_id,
      jsonb_build_object('title', OLD.title, 'price', OLD.price, 'product_id', OLD.id));
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS log_product_activity ON public.products;
CREATE TRIGGER log_product_activity
  AFTER INSERT OR UPDATE OF is_active OR DELETE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.log_product_activity();

-- 3. Admin hide / unhide
CREATE OR REPLACE FUNCTION public.log_moderation_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  p record;
BEGIN
  SELECT id, title, user_id INTO p FROM public.products WHERE id = COALESCE(NEW.product_id, OLD.product_id);
  INSERT INTO public.activity_log (kind, actor_id, product_id, seller_id, details)
  VALUES (
    CASE WHEN TG_OP = 'INSERT' THEN 'admin_hid' ELSE 'admin_unhid' END,
    auth.uid(), p.id, p.user_id,
    jsonb_build_object('title', p.title, 'reason', CASE WHEN TG_OP = 'INSERT' THEN NEW.reason END)
  );
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS log_moderation_activity ON public.product_moderation;
CREATE TRIGGER log_moderation_activity
  AFTER INSERT OR DELETE ON public.product_moderation
  FOR EACH ROW EXECUTE FUNCTION public.log_moderation_activity();

-- 4. Pattern orders: checkout started, sale, free download, checkout not finished
CREATE OR REPLACE FUNCTION public.log_order_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  kind text;
  title text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    kind := CASE
      WHEN NEW.status = 'pending' THEN 'checkout_started'
      WHEN NEW.status = 'completed' AND COALESCE(NEW.amount, 0) = 0 THEN 'free_download'
      WHEN NEW.status = 'completed' THEN 'sale'
      ELSE NULL END;
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    kind := CASE
      WHEN NEW.status = 'completed' AND COALESCE(NEW.amount, 0) = 0 THEN 'free_download'
      WHEN NEW.status = 'completed' THEN 'sale'
      WHEN NEW.status = 'expired' THEN 'checkout_abandoned'
      ELSE NULL END;
  END IF;
  IF kind IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT p.title INTO title FROM public.products p WHERE p.id = NEW.product_id;
  INSERT INTO public.activity_log (kind, actor_id, product_id, seller_id, order_id, details)
  VALUES (
    kind, NEW.buyer_id, NEW.product_id, NEW.seller_id, NEW.id,
    jsonb_build_object(
      'title', title,
      'amount', NEW.amount,
      'guest', NEW.buyer_id IS NULL,
      'session', NEW.stripe_session_id
    )
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS log_order_activity ON public.orders;
CREATE TRIGGER log_order_activity
  AFTER INSERT OR UPDATE OF status ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.log_order_activity();

-- 5. New accounts
CREATE OR REPLACE FUNCTION public.log_signup_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.activity_log (kind, actor_id, details)
  VALUES ('signup', NEW.id, jsonb_build_object('username', NEW.username));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS log_signup_activity ON public.profiles;
CREATE TRIGGER log_signup_activity
  AFTER INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.log_signup_activity();

-- 6. One-time backfill from existing data (only when the log is empty):
--    past checkouts/sales/free downloads and when each listing was created.
--    Past publishes/hides weren't recorded anywhere, so they can't be filled in.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.activity_log) THEN
    INSERT INTO public.activity_log (created_at, kind, actor_id, product_id, seller_id, order_id, details)
    SELECT o.created_at,
      CASE
        WHEN o.status = 'completed' AND COALESCE(o.amount, 0) = 0 THEN 'free_download'
        WHEN o.status = 'completed' THEN 'sale'
        WHEN o.status = 'expired' THEN 'checkout_abandoned'
        ELSE 'checkout_started' END,
      o.buyer_id, o.product_id, o.seller_id, o.id,
      jsonb_build_object('title', p.title, 'amount', o.amount, 'guest', o.buyer_id IS NULL,
        'session', o.stripe_session_id, 'backfilled', true)
    FROM public.orders o
    LEFT JOIN public.products p ON p.id = o.product_id;

    INSERT INTO public.activity_log (created_at, kind, product_id, seller_id, details)
    SELECT p.created_at, 'listing_created', p.id, p.user_id,
      jsonb_build_object('title', p.title, 'price', p.price, 'backfilled', true)
    FROM public.products p;
  END IF;
END $$;

-- Check it worked:
-- SELECT kind, count(*) FROM public.activity_log GROUP BY kind ORDER BY 2 DESC;
