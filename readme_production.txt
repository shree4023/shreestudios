SHREE STUDIO ADMIN — PRODUCTION STABILIZED BUILD
================================================

This build keeps the existing premium navy + gold + white design and core billing/CMS functionality, while applying stability, cleanup and consistency fixes.

MAIN FIXES
----------
1. Removed duplicate previewReceipt implementation.
2. Removed stale commented studioDocBrand implementation.
3. Removed duplicate Shoot Management toast declaration.
4. Fixed local restore() inline-handler bug in Shoot Management quick-add modals.
5. Standardized UI wording from "Explosing" to "Freelance Shoot" without changing database shoot_kind values.
6. Fixed Daily Collection writes to use canonical `amount`.
7. Invoice status is now derived as Pending / Partially Paid / Paid.
8. Multi-target Receive Amount now generates unique receipt numbers per allocation.
9. Added safer Supabase error messages.
10. Fixed two unmatched braces in admin.css.
11. Added cache-busting versions for updated JS.
12. Added repeatable smoke tests.

DATABASE
--------
Run these in Supabase SQL Editor, in this order (skip migrations already applied):
1. SQL/FINAL_PRODUCTION_MIGRATION_V12.sql
2. SQL/INVOICE_MULTIPLE_EVENTS_MIGRATION.sql
3. SQL/shoot_management_schema.sql (if Shoot Management schema has not been installed)
4. SQL/shoot_management_invoice_event_groups_migration.sql

The new invoice-event group migration adds event_dates/reporting_time to sm_sessions,
consolidates multiple dates for the same program into one Event Session, and keeps
photographer/payment assignments linked to the consolidated session.

This migration:
- consolidates daily_collections to `amount`
- removes retired photo_portfolio_master because Event Master is the Portfolio source
- keeps Service Master description
- adds useful indexes
- removes retired Shoot Management equipment/daily-work objects
- enforces invoice-linked shoot cascade deletion

TESTING
-------
From this folder:
node tests/smoke-test.js

The build has passed:
- admin.js syntax check
- shoot-management.js syntax check
- duplicate function check
- inline-handler global reference check
- CSS brace/balance check
- key regression checks for Daily Collection, Invoice status and multi-target receipts

IMPORTANT
---------
The ZIP cannot authenticate against your private Supabase project automatically. After applying the SQL migration, perform the normal browser smoke flow:
Login -> Dashboard -> Client -> Item -> Event -> Invoice -> Receive Amount -> Receipt -> Studio Bill -> Quotation -> Shoot Management -> Website CMS -> Logout.


V12 ARCHITECTURE
----------------
- Runtime JavaScript is split into core, dashboard, reports, billing, masters and website modules.
- Dashboard now loads only dashboard data first; section data is loaded on demand.
- Global Search, Notifications, Activity Log and Client 360° are included.
- Invoice + invoice items use a transaction-safe Supabase RPC when V12 migration is applied.
- Image uploads enforce type, size and minimum dimensions.
- UI label is "Freelance Shoot"; database shoot_kind remains "freelancer" for compatibility.
- WhatsApp desktop fallback explicitly tells the user: "PDF downloaded. Attach it in WhatsApp."

LATEST UPDATE — INVOICE & SHOOT OPERATIONS
-----------------------------------------
- Event Name must match Event Master; Add Event Master is available from New Invoice.
- Invoice PDF uses aligned Bill To / Event Details cards and prints Notes / Remarks at the end.
- Shoot Management groups all invoice dates for the same program/location/reporting time into one Event Session.
- Photographer assignment is entered once for the grouped dates, with total calculated as daily rate × event days.
- Shoot Detail PDF includes invoice events, grouped sessions, assigned photographers and payment ledger.
- Run SQL/shoot_management_invoice_event_groups_migration.sql after the existing invoice and Shoot Management migrations.


V14 UPDATE (2026-11-28)
----------------------
1. Before using multi-reference Receive Amount, run SQL/RECEIPT_BATCH_ATOMIC_MIGRATION.sql in Supabase SQL Editor. This adds an additive RPC; it does not drop or rename existing tables/columns.
2. The updated UI calls create_receipt_batch for multi-allocation receipt saves. The RPC inserts all receipt rows and updates invoice / studio bill balances in one database transaction.
3. Invoice and Studio Bill payment summaries now share one calculation helper in js/dashboard/dashboard.js.
4. The Notifications topbar button is enabled again.
5. Navy + Champagne focus, notification and responsive styling is added to css/admin-v12.css.
6. Existing SQL RLS policies have NOT been automatically replaced. Admin-role hardening requires confirming the live Supabase admin-role source/claims first; do not apply a generic policy that may lock out the owner.
7. Run: node tests/smoke-test.js


SECURITY AUDIT UPDATE — 2026-12-29
---------------------------------
- See docs/SECURITY_AND_CODE_AUDIT_2026-12-29.md for verified checks and remaining risks.
- SQL/rls_fix.sql is now intentionally a no-op safety hold; do not expect it to apply RLS policies.
- Do NOT blindly rerun historical SQL files: several contain broad authenticated CRUD policies.
- Live Supabase admin-role information is required before safe admin-only RLS policies can be authored.
- Admin local asset cache-busting token refreshed to 20261229-audit1.
