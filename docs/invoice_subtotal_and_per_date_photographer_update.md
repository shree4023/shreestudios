# Invoice and Shoot Management update

## Included changes

1. Invoice-linked Event Shoots now show every invoice event date separately in the Shoot Details view. Each date has its own **Assign Photographer** action; multiple photographers can be assigned to the same date. New assignments store `assignment_date` and are costed as one day each.
2. Invoice Subtotal is editable only when all selected item rates are zero. If any item has a positive rate, Subtotal is calculated from item quantity × rate and remains read-only. Custom package invoices can use a zero-rate Item Master line and enter a manual subtotal. Discount, advance, grand total, and remaining amount use that subtotal.
3. Invoice Event Details dates must be entered in ascending order. The date picker applies previous/next date bounds where possible, and Save performs a second validation so out-of-order dates are rejected.

## Supabase migration

Run `SQL/shoot_management_per_date_photographers.sql` in Supabase SQL Editor. Then re-run `SQL/shoot_management_invoice_event_groups_migration.sql` so the invoice-sync trigger preserves date-specific daily assignment amounts.

For a fresh database, `SQL/shoot_management_schema.sql` now includes the `assignment_date` column and index.

Legacy photographer assignments have `assignment_date = NULL`. They remain visible on every date in that event group for backward compatibility. New assignments are date-specific. If you want old assignments converted, first decide which event dates they should belong to; an automatic conversion would guess and could duplicate or misplace crew records.
