# POS and shared inventory
- Complete counter sales only through the owner-checked, idempotent `create_pos_sale` transaction; never write POS tables directly, to prevent duplicate receipts and partial stock deductions.
- Keep counter payments recorded separately from online wallet earnings and commissions; counter money has already been collected outside the app.
- Paid online order items reserve stock on insertion, and cancellation restores only items flagged `inventory_deducted`; historical orders must not be retroactively decremented or restored.
- Use `InventorySync` for catalog invalidation and `usePosSummary` for owner-scoped receipt subscriptions; remove channels in effect cleanup to avoid duplicate listeners.
- Use database aggregate POS totals rather than paginated receipt rows for dashboard revenue; receipt-history pagination must not cap financial totals.

# Store-run delivery
- Riders are linked to shops via `store_riders`; assignment, billing, invites go only through `invite_rider`/`respond_rider_invite`/`assign_order_rider`/`bill_delivery` RPCs, which enforce owner/rider checks and the ±₵3 bound server-side.
- Delivery fees are paid in cash to the rider: online checkout charges goods only (`delivery_fee` = 0); `suggested_delivery_fee`/`final_delivery_fee` are informational.
- Fee formula lives in both `src/lib/deliveryFee.ts` and `public.delivery_fee_for_km`; change both together.
- `orders.delivery_person_id` is the assigned rider; riders can only read orders assigned to them.

# Shop payment choice
- `stores.online_payment_enabled=false` shops are paid directly by MoMo: create orders only via `create_direct_orders`, reveal the number only via `get_direct_payment_details` (buyer + confirmed), mark paid only via `mark_direct_payment_received` (owner); `initialize-payment` rejects such shops. Why: the payout number must never leak before confirmation and payment state is server-owned.
- Commission is off (all `category_commissions` = 0); keep the ledger code for history rather than removing it. Why: platform revenue is subscriptions only.
