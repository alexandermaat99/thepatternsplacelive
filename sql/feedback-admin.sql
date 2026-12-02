-- Feedback: fix submissions, admin inbox, and privacy.
-- Run in the Supabase SQL editor. Safe to run more than once.
-- Requires public.is_admin().

-- 1. The feedback form has sent an email field since March 2026, but this
--    column was never created, so every submission failed. (The site now
--    saves feedback without the email until this runs.)
ALTER TABLE public.feedback ADD COLUMN IF NOT EXISTS email text;

-- 2. Admin inbox: mark feedback as handled.
ALTER TABLE public.feedback ADD COLUMN IF NOT EXISTS handled_at timestamptz;
ALTER TABLE public.feedback ADD COLUMN IF NOT EXISTS handled_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- 3. Privacy. The old policy let ANY anonymous visitor read every anonymous
--    feedback message (including contact emails) through the public API.
--    Feedback is now written and read only by the server; admins can read.
DROP POLICY IF EXISTS "Users can read their own feedback" ON public.feedback;
DROP POLICY IF EXISTS "Anyone can submit feedback" ON public.feedback;
DROP POLICY IF EXISTS "Admins read feedback" ON public.feedback;
CREATE POLICY "Admins read feedback" ON public.feedback
  FOR SELECT USING (public.is_admin());

-- Check: should list "Admins read feedback" (plus the service-role policy).
-- SELECT policyname FROM pg_policies WHERE tablename = 'feedback';
