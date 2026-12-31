# Receive Amount and Item Master Rate Fixes

## Collection → Receive Amount
- Selecting a client from the Client Master now immediately loads that client's pending invoices and Studio Bills.
- Entering or changing a receipt amount re-allocates the amount to pending dues; editing a receipt re-allocates only against its original linked document.
- Existing receipts remain linked to one invoice or Studio Bill. The form now prevents an edit from silently dropping or ignoring additional selected documents.
- Remaining balances continue to be calculated from saved receipts and the linked document total. Receipt preview/PDF uses the saved receipt and current linked balance.

## Item Master → Rate
- Item Master stores a persistent default rate in `public.items.rate`.
- Invoice, Studio Bill and Quotation item rows prefill the default rate when an item is selected; each document row remains manually editable without changing the master rate.
- Existing item rates are retained when editing documents.

## Supabase
The project includes `SQL/item_master_rate_migration.sql`. Run it once in the Supabase SQL Editor if the `items.rate` column is not already present.
