# SHREE STUDIO — Code & Security Audit (2026-12-29)

## Verified checks

- `node tests/smoke-test.js`: 68/68 checks passed.
- All JavaScript files under `js/` pass Node syntax validation (included in the smoke test).
- Admin HTML local script references resolve to files in this package.
- CSS brace-balance checks pass for admin, shoot-management, htmlpdf and admin-v12 stylesheets.
- No service-role key literal was found in the frontend source inspected. The publishable/anon key is expected to be browser-visible; it must never be treated as authorization.
- The unused `js/billing/studio-bill old.js` file was removed; no source references to it were found.
- Admin asset cache-busting tokens were refreshed to `20261229-audit1`.

## High-priority security findings — not safe to auto-fix without live role information

1. Several SQL files grant all CRUD operations to every `authenticated` user using `USING (true)` / `WITH CHECK (true)`. This is authenticated-user access, not admin-only access.
2. `SQL/database.sql` and `SQL/rls_fix.sql` expose `website_settings` to anonymous reads using `USING (true)`. That table includes contact and profile settings; confirm whether every field is intended to be public. Prefer a public-safe view or a dedicated public settings table.
3. `SQL/database.sql` grants authenticated users broad storage update/delete access to the `studio-assets` bucket. The live bucket policies must be checked and narrowed.
4. `SQL/SUPABASE_SETUP.sql` intentionally exposes selected CMS tables for public reads. Review each table's columns and active/public filtering; do not expose private fields through a public table policy.
5. Shoot-management policies using `auth.uid() IS NOT NULL` still allow every signed-in user, not only studio admins.

`SQL/rls_fix.sql` has been changed to a safety hold (no-op) so it no longer encourages applying the previous unrestricted policy set. Other historical/setup migrations still contain broad policies and must not be blindly rerun.

## Why RLS was not rewritten automatically

The package does not establish a trusted admin-role source. A guessed `app_metadata` claim or role-table policy could either leave data exposed or lock the legitimate owner out. Confirm the deployed admin identity mechanism first, then write and test table-specific policies.

## Live verification still required

- Inspect actual policies in the Supabase project and compare them with all SQL files.
- Verify storage bucket privacy and object policies.
- Test anonymous, owner/admin, staff, and expired-session access.
- Exercise login/logout, invoice save, receipt batch save, PDF/share, daily collection, shoot assignment and public enquiry flows against the deployed database.
- Confirm the actual deployed environment variables and rotate any credential if a service-role secret was ever exposed.

## Deployment note

This ZIP contains frontend and SQL source only. It cannot prove the live Supabase state or run browser-based end-to-end tests against the user's project. Do not describe the deployment as fully secure until the live checks above pass.
