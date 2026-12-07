-- What a pattern is for (sewing, knitting or crochet), and how much yarn a
-- knitting or crochet pattern needs. Run in the Supabase SQL editor.
-- Existing listings become 'sewing', so nothing about them changes.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS craft text NOT NULL DEFAULT 'sewing';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_schema = 'public' AND table_name = 'products'
      AND constraint_name = 'products_craft_check'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_craft_check CHECK (craft IN ('sewing', 'knitting', 'crochet'));
  END IF;
END $$;

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS yarn_requirements jsonb;

COMMENT ON COLUMN public.products.craft IS 'sewing | knitting | crochet';
COMMENT ON COLUMN public.products.yarn_requirements IS
  'Optional, knitting/crochet only. { weight, suggested, toolSize, gauge, unit: yards|meters, sizes: [{ label, amount }] }';

-- Make the API see the new columns right away.
NOTIFY pgrst, 'reload schema';
