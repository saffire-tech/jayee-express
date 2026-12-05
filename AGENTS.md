# POS and shared inventory
- Complete counter sales only through the owner-checked, idempotent `create_pos_sale` transaction; never write POS tables directly, to prevent duplicate receipts and partial stock deductions.
- Keep counter payments recorded separately from online wallet earnings and commissions; counter money has already been collected outside the app.
- Paid online order items reserve stock on insertion, and cancellation restores only items flagged `inventory_deducted`; historical orders must not be retroactively decremented or restored.
- Use `InventorySync` for catalog invalidation and `usePosSummary` for owner-scoped receipt subscriptions; remove channels in effect cleanup to avoid duplicate listeners.
- Use database aggregate POS totals rather than paginated receipt rows for dashboard revenue; receipt-history pagination must not cap financial totals.
