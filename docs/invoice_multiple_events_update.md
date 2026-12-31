# Multiple Event Details in Invoice

## What changed
- New Invoice now supports multiple event rows.
- Each row stores Date, Event Name, Reporting Time, and Location.
- Invoice Preview, Print, and generated A4 PDF render all event rows in a table.
- WhatsApp invoice sharing uses one PDF-generation flow, opens the client chat with event and payment details, and downloads the PDF for attachment when the browser cannot share files directly.
- Existing invoice columns (`event_id`, `start_date`, `end_date`, `location`) are retained for backward compatibility.

## Required Supabase step
1. Open Supabase Dashboard → SQL Editor.
2. Open and run `SQL/INVOICE_MULTIPLE_EVENTS_MIGRATION.sql`.
3. Refresh/reload the SHREE STUDIO Admin page after the SQL completes.

The migration creates `public.invoice_events` and an authenticated, transaction-safe save function. It does not delete or rewrite existing invoices. Existing invoices without event rows continue to show their legacy event information where available.
