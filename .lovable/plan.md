# Lock cancelled orders, block cancelling confirmed orders, one-tap payment copy

## What changes
1. **Cancelled orders are locked.** Once a customer or shop cancels, nothing about the order can change: no status change, no rider assignment, no payment marking, no delivery billing. The shop's status dropdown becomes a read-only "Cancelled" badge.
2. **Confirmed orders can't be cancelled.** After the shop confirms, neither the shop nor the customer can cancel. The shop's dropdown no longer offers "Cancelled" (or "Pending") for confirmed orders; it only allows moving forward to Completed. The customer's cancel button only appears while the order is pending (already the case).
3. **Copy everything for direct MoMo payments.** On the "Pay <shop> by MoMo" card the customer gets separate copy buttons for the number, the amount and the reference, plus a "Copy all" button that copies one block:
   `MoMo: 0241234567 (MTN MoMo) · Amount: ₵120 · Reference: #8bb2146b`
   Each button shows "Copied" briefly, so the customer can switch to their MoMo app and paste without coming back.

## Technical details
- Migration: extend `prevent_completed_order_status_change` (BEFORE UPDATE trigger on `orders`) to also: raise when `OLD.status = 'cancelled'` and any column changes (`NEW IS DISTINCT FROM OLD`); raise when `OLD.status IN ('confirmed','completed')` and `NEW.status IN ('cancelled','pending')`. Applies to everyone incl. service role, so `cancel-order-refund`, RPCs (`assign_order_rider`, `bill_delivery`, `mark_direct_payment_received`) are covered automatically. Existing data is untouched.
- `src/components/seller/OrdersTable.tsx`: cancelled → badge (like completed); confirmed → options limited to Confirmed/Completed; show the DB error message in the toast on failure.
- `src/components/seller/OrderDetailDialog.tsx`: hide edit actions when cancelled (rider assign already hidden; payment button already hidden).
- `src/components/payments/DirectPaymentCard.tsx`: per-field copy buttons (number, amount, reference) and "Copy all"; clipboard fallback via a hidden textarea when `navigator.clipboard` is unavailable.
- Add `tests/order-locks.sql` (rollback-only): cancelled order rejects updates; confirmed order rejects cancel; pending order can still be cancelled.
- Memory: save the order-lock rule to `features/order-management.md`.
