# Shree Studio Admin — Production Stabilization

## Applied in this build
- Removed duplicate `previewReceipt()` implementation.
- Removed stale commented `studioDocBrand()` implementation.
- Removed the duplicate `toast()` declaration from Shoot Management.
- Standardized the Shoot Management UI term to **Freelance Shoot** (internal `shoot_kind=freelancer` remains unchanged for database compatibility).
- Daily Collection now writes the canonical `amount` column only; the UI can still read legacy `income_amount` data until the migration is applied.
- Invoice status is now derived from total/advance (`Pending`, `Partially Paid`, `Paid`) instead of always saving `Pending`.
- Added user-safe Supabase error mapping for common duplicate-key, foreign-key, RLS and check-constraint errors.
- Added date-range and amount validation helpers for future module reuse.
- Updated JS cache-busting versions.
- Added a repeatable Node smoke test under `tests/smoke-test.js`.

## Database cleanup to apply in Supabase
Run `SQL/FINAL_PRODUCTION_MIGRATION_V11.sql` once after taking a normal database backup/export. It consolidates the Daily Collection field to `amount`, removes the retired Portfolio Master table, normalizes Service Master, adds useful indexes, and removes retired Shoot Management objects.

## Not changed intentionally
- Existing Supabase publishable key architecture.
- Existing premium navy/gold/white visual system.
- Invoice, Quotation, Receipt, Studio Bill-Book, Website CMS and core Shoot Management functionality.
- Freelancer workday scheduling remains because it is part of Freelance Shoot scheduling, not a separate Daily Working module.


## 2026-11-21 — Admin billing improvements
- Added a fixed default rate to Item Master and included a Supabase migration.
- Converted Invoice and Quotation item pickers to searchable text + datalist with Item Master validation.
- Converted Invoice and Quotation client/event pickers to searchable master-backed inputs.
- Auto-fills the Item Master rate when a different item is selected; each document line remains manually editable.
- Included Daily Collection entries in dashboard today collection and monthly revenue/collection totals.
- Added spacing between Invoice action buttons.


## 2026-11-21 — Invoice PDF & grouped Event Sessions
- Added strict Event Master validation for every invoice Event Name and quick-add Event Master entry.
- Matched Bill To and Event Details card styling in the invoice PDF; added a final Notes / Remarks block and corrected discount display.
- Added Shoot Management migration to group invoice dates by program, location and reporting time into one Event Session.
- Added one-form photographer assignment across all dates in a grouped session.
- Added A4-printable Shoot Detail PDF with event rows, grouped sessions, crew assignments and payment ledger.
