-- SHREE STUDIO: optional Google Maps settings for website_settings
-- Run this once in Supabase SQL Editor. Existing rows and fields are preserved.
DO $$
BEGIN
  IF to_regclass('public.website_settings') IS NOT NULL THEN
    ALTER TABLE public.website_settings
      ADD COLUMN IF NOT EXISTS office_map_url text,
      ADD COLUMN IF NOT EXISTS office_map_embed_url text,
      ADD COLUMN IF NOT EXISTS office_map_label text,
      ADD COLUMN IF NOT EXISTS map_enabled boolean NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS team_members jsonb NOT NULL DEFAULT '[]'::jsonb;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';

-- Optional team roster: update website_settings.team_members with a JSON array.
-- Example: [{\"name\":\"Photographer Name\",\"role\":\"Lead Photographer\",\"speciality\":\"Wedding & Candid\",\"camera\":\"Sony A7 IV\",\"profile_photo_url\":\"https://...\"}]
-- Example (replace the value with your actual Google Maps share URL):
-- UPDATE public.website_settings
-- SET office_map_url = 'https://www.google.com/maps/search/?api=1&query=SHREE+STUDIO+Jalgaon',
--     office_map_label = 'Visit SHREE STUDIO',
--     map_enabled = true;
