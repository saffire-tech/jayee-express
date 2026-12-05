# Shop payment choice: in-app or direct MoMo

## What changes for people
- **Shop owners:** Store Settings gets an "Accept payment in the app" switch, next to the Delivery switch. When it is off, customers pay the shop directly by MoMo. The owner must have a MoMo payout number saved before turning it off.
- **Customers (switch off):** checkout places the order without paying. The order shows "Waiting for shop to confirm". Once the owner confirms it, the order page shows the shop's MoMo number, network (MTN, Telecel, AirtelTigo) and account name, with a Copy button and short steps: dial or open your MoMo app, send the total, use the order number as reference.
- **Owner after payment:** a "Mark payment received" button on the order. Until then the order shows "Awaiting payment". The owner can cancel unpaid orders.
- **Mixed carts:** each shop's part follows that shop's setting. In-app shops are paid at checkout as now. Direct-pay shops become separate unpaid orders.
- **No commission anywhere:** the platform only earns from monthly subscriptions. In-app payments credit the full goods amount to the seller's wallet.

## Steps
1. Add a per-shop setting (in-app payment on by default) and a "direct MoMo" payment method on orders.
2. Store Settings switch, blocked until a MoMo payout number exists.
3. Checkout: split direct-pay shops into unpaid orders created on the server, with price and stock checks the same as in-app orders.
4. Order page for the customer: payment card with number, network, name and Copy button, shown only after the order is confirmed.
5. Seller order details: "Mark payment received" and an "Awaiting payment" label.
6. Remove commission: set every category rate to 0, stop recording new commission, credit sellers in full. Old ledger rows stay as history.
7. Update help text and emails that mention commission or say payment is always in-app.

## Technical details
- `stores.online_payment_enabled boolean not null default true`; `orders.payment_method text` ('online' | 'direct_momo'), `orders.payment_status` gains `awaiting_direct` and `paid_direct`.
- New security-definer RPCs: `create_direct_orders(...)` (validates prices, variants, stock and city from the DB, inserts orders with status pending), `get_direct_payment_details(_order_id)` (returns payout number/network/name only to the order's buyer when status is confirmed or later, and the shop uses direct pay), `mark_direct_payment_received(_order_id)` (owner only).
- Stock: direct-pay orders reserve stock on insert using the existing `inventory_deducted` path; cancellation restores it.
- `initialize-payment` rejects shops with in-app payment off; `finalize_order_payment` and the webhook stop writing commission. `category_commissions` rates are set to 0 rather than dropped.
- Wallets are not credited for direct-pay orders (the money never passes through the platform).
- Tests: buyer can't see the number before confirmation, non-buyer never sees it, only the owner can mark paid, sellers get 100% of online goods.

## Optional ideas
- Let the customer upload a payment screenshot or transaction ID for the owner to check.
