# Supabase Security Review — Action Required

The supplied SQL contains broad `TO authenticated USING (true) WITH CHECK (true)` policies on business tables. This means any authenticated account allowed by those policies may have broad read/write access. The ZIP does not establish a reliable admin-role claim/table that can safely distinguish the studio owner from other authenticated users.

## Do not blindly replace policies

A generic `auth.jwt()` role check could lock out the existing owner if the deployed JWT does not contain the expected claim. Before hardening, confirm one of these in the live Supabase project:

- a trusted `app_metadata` admin claim managed only by server-side admin tooling; or
- a protected user-role mapping table and a carefully secured role-check function.

Then apply least-privilege policies table by table. In particular:

- `activity_logs`: authenticated admin read; inserts only through a trusted audit path; no client-side update/delete.
- `website_settings`: split public website fields from private/admin-only settings before restricting access.
- `studio-assets`: avoid public write/update/delete; allow only authorized admin uploads and reads appropriate to the public gallery.
- master and billing tables: owner/admin only; no unrestricted authenticated CRUD.

## Live checks still required

1. Inspect deployed policies in Supabase, not only the SQL files in this ZIP.
2. Verify the actual `studio-assets` bucket public/private setting.
3. Confirm no service-role key is present in frontend files or deployment variables exposed to the browser.
4. Test owner, staff, anonymous, and expired-session behavior before deploying policy changes.

No destructive RLS changes were made in this code update because the live role model was not supplied.
