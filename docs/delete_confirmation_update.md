# Unified Delete Confirmation Update

- Added `confirmDelete(message, title)` in `js/core/app.js`.
- Replaced native browser confirmations for delete actions with the shared custom confirmation dialog.
- Cancel, Escape, and backdrop click cancel the operation; only **Yes, delete** resolves as confirmed.
- Dialog includes keyboard focus handling, accessible alert-dialog semantics, safe text rendering, and duplicate-dialog protection.
- Styling is in `css/admin-v12.css`; cache-busting references are updated in `admin.html`.
- Existing Supabase delete calls, refresh behavior, and database error handling are preserved.

Validation performed: Node.js syntax checks and the project's `tests/smoke-test.js` (58/58 checks passed).
