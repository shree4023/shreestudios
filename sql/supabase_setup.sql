-- SHREE STUDIO PUBLIC WEBSITE
-- Safe public-web RLS setup for the existing Supabase project.
-- Run this in Supabase SQL Editor AFTER confirming the tables exist.

DO $$
DECLARE
  t text;
  policy_name text;
BEGIN
  -- Public-read CMS tables. The website only needs SELECT access.
  FOREACH t IN ARRAY ARRAY[
    'service_master',
    'photo_service_master',
    'event_master',
    'events',
    'website_photos',
    'packages',
    'website_settings',
    'home_banners',
    'teasers',
    'client_reviews',
    'reviews'
  ] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      policy_name := 'Public website read ' || t;
      IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname='public' AND tablename=t AND policyname=policy_name
      ) THEN
        EXECUTE format(
          'CREATE POLICY %I ON public.%I FOR SELECT TO anon, authenticated USING (true)',
          policy_name, t
        );
      END IF;
    END IF;
  END LOOP;

  -- Booking enquiries: public website may INSERT only.
  IF to_regclass('public.website_enquiries') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.website_enquiries ENABLE ROW LEVEL SECURITY';
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname='public' AND tablename='website_enquiries' AND policyname='Public website create enquiries'
    ) THEN
      EXECUTE 'CREATE POLICY "Public website create enquiries" ON public.website_enquiries FOR INSERT TO anon, authenticated WITH CHECK (true)';
    END IF;
  END IF;
END $$;

-- Booking form compatibility: the public site submits event-day count and selected package.
-- Older website_enquiries tables may not have these fields yet (PostgREST PGRST204).
DO $$
BEGIN
  IF to_regclass('public.website_enquiries') IS NOT NULL THEN
    ALTER TABLE public.website_enquiries
      ADD COLUMN IF NOT EXISTS event_days integer NOT NULL DEFAULT 1;
    ALTER TABLE public.website_enquiries
      ADD COLUMN IF NOT EXISTS package_name text;
  END IF;
END $$;

-- Tell PostgREST to refresh its schema cache after the column migration and RPC update.
NOTIFY pgrst, 'reload schema';

-- Public calendar must never SELECT customer names, phone numbers, email or messages.
-- Expose date-only rows through a narrowly scoped SECURITY DEFINER function.
DO $$
BEGIN
  IF to_regclass('public.website_enquiries') IS NOT NULL THEN
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION public.get_public_enquiry_dates()
      RETURNS TABLE(event_start_date date, event_end_date date)
      LANGUAGE sql
      STABLE
      SECURITY DEFINER
      SET search_path = pg_catalog, public
      AS $body$
        SELECT e.event_start_date::date, COALESCE(e.event_end_date, e.event_start_date)::date
        FROM public.website_enquiries AS e
        WHERE e.event_start_date IS NOT NULL
      $body$
    $fn$;
    EXECUTE 'REVOKE ALL ON FUNCTION public.get_public_enquiry_dates() FROM PUBLIC';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.get_public_enquiry_dates() TO anon, authenticated';
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_website_enquiries_dates ON public.website_enquiries (event_start_date, event_end_date)';
  END IF;
END $$;

-- Optional: if website photos are frequently filtered by placement.
DO $$
BEGIN
  IF to_regclass('public.website_photos') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_website_photos_placement
      ON public.website_photos (placement_type, placement_id, active);
  END IF;
END $$;

-- Quick verification:
-- SELECT tablename, policyname, cmd FROM pg_policies WHERE schemaname='public' ORDER BY tablename, policyname;
