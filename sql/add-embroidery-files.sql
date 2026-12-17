-- Machine embroidery designs and .zip files.
--
-- Run in the Supabase SQL editor. Safe to run more than once.
-- Requires public.is_admin() and add-craft-and-yarn-requirements.sql.

-- 1. "Machine embroidery" as a pattern type, with its own details
ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_craft_check;
ALTER TABLE public.products
  ADD CONSTRAINT products_craft_check CHECK (craft IN ('sewing', 'knitting', 'crochet', 'embroidery'));

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS embroidery_details jsonb;

-- 2. Safety-check results for uploaded .zip files (written only by the server)
CREATE TABLE IF NOT EXISTS public.product_file_scans (
  path text PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ok boolean NOT NULL,
  dangerous boolean NOT NULL DEFAULT false,
  formats text[] NOT NULL DEFAULT '{}',
  has_pdf boolean NOT NULL DEFAULT false,
  file_count integer NOT NULL DEFAULT 0,
  total_size bigint NOT NULL DEFAULT 0,
  issues text[] NOT NULL DEFAULT '{}',
  scanned_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.product_file_scans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Owners and admins read file scans" ON public.product_file_scans;
CREATE POLICY "Owners and admins read file scans" ON public.product_file_scans
  FOR SELECT USING ((select auth.uid()) = owner_id OR public.is_admin());

-- 3. A listing can't be live with a .zip that hasn't passed the check,
--    however it's saved (sell form, Edit Product, publish button).
CREATE OR REPLACE FUNCTION public.require_scanned_zips()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  f text;
BEGIN
  IF NEW.is_active AND NEW.files IS NOT NULL THEN
    FOREACH f IN ARRAY NEW.files LOOP
      IF lower(f) LIKE '%.zip' AND NOT EXISTS (
        SELECT 1 FROM public.product_file_scans s WHERE s.path = f AND s.ok
      ) THEN
        RAISE EXCEPTION 'A .zip file on this listing hasn''t passed the safety check yet. Remove it and upload it again.'
          USING ERRCODE = 'check_violation';
      END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS require_scanned_zips ON public.products;
CREATE TRIGGER require_scanned_zips
  BEFORE INSERT OR UPDATE OF is_active, files ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.require_scanned_zips();

-- Check it worked:
-- SELECT column_name FROM information_schema.columns WHERE table_name = 'products' AND column_name = 'embroidery_details';
-- SELECT tablename FROM pg_tables WHERE tablename = 'product_file_scans';
