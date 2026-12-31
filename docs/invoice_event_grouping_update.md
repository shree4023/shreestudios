# Invoice Events & Shoot Management Update

## Invoice form
- Event Name is validated against Event Master; invalid free text cannot be saved.
- Use **Add Event Master** to create a missing program without losing the invoice draft.

## Invoice PDF
- Bill To and Event Details use matching, aligned cards.
- All event rows display in a compact table.
- Notes / Remarks render after the payment/signature area.
- Print styling targets A4 and avoids clipping long content.

## Shoot Management
- Invoice event rows with the same program, location and reporting time are grouped into one Event Session.
- All dates appear together in that session.
- Photographer is assigned once to the group; daily-rate totals are calculated over all grouped dates.
- **Download Detail PDF** prints booking overview, invoice event details, grouped sessions, crew assignments and payment ledger in A4.

## Required Supabase migration
Run `SQL/shoot_management_invoice_event_groups_migration.sql` after the existing Invoice Multiple Events and Shoot Management schema migrations. It adds grouped session fields, migrates existing daily sessions, preserves photographer/payment links, and resynchronizes the shoot after invoice event rows are saved.
