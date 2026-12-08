-- Links on a designer's profile (website, Instagram, YouTube, ...), shown on
-- their public shop page. Up to 5, each {"url": "https://..."}; the site picks
-- the icon and label from the URL.
--
-- Run in the Supabase SQL editor. Safe to run more than once.
-- Users update their own row through the existing profiles UPDATE policy; the
-- API validates the URLs.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS links jsonb NOT NULL DEFAULT '[]'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_links_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_links_check
      CHECK (jsonb_typeof(links) = 'array' AND jsonb_array_length(links) <= 5);
  END IF;
END $$;

-- Check it worked (should return 1 row):
-- SELECT column_name FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'links';
