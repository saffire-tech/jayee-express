# Store-run delivery (replaces the current rider system)

## What changes for each person

Shop owner
- A "Delivery" on/off switch in Store Settings. Off: checkout offers pickup only for that store. On: "Deliver to me" becomes available.
- A "My Riders" section: invite a rider by email or phone (they must already have an account), see pending invites and active riders, remove a rider.
- When processing a delivery order, the owner picks one of their riders. Only riders with a paid-up weekly subscription can be picked.

Customer
- When delivery is chosen, checkout shows "Estimated delivery cost: about GH¢X" from the distance between the store pin and the delivery pin.
- Only the goods are paid in the app. The delivery fee is paid to the rider in cash.
- Order details show the rider's final bill once it's set.

Rider
- Gets an invite notification and can accept or decline it. A rider can work for more than one shop.
- Gets notified when assigned. Sees the pickup and destination on the map, the suggested fee, and adjusts it by up to ₵3 up or down before sending the bill.
- Their dashboard shows the weekly subscription (GH¢50.00, paid with Paystack). When it lapses they become inactive, can't be assigned, and see a "Renew" prompt.

## Fee rule
Suggested fee = ₵12 for the first km + ₵2 for each extra km (rounded up). 5 km = ₵20. Final fee = suggested ± up to ₵3, and never below ₵0.

## What gets retired
- The platform-wide rider pool, "available orders" claiming, distance zone price tiers, and the admin rider application review.
- The monthly rider subscription. It is replaced by the weekly one, and existing active subscriptions are honoured until they expire.
- Delivery fees charged online, rider wallet credits for delivery, and delivery payouts. Delivery money is now cash between the customer and the rider.
- Past orders keep their recorded data unchanged.

## Order flow
```text
Customer checks out (delivery, estimate shown) -> pays for goods online
  -> Owner confirms the order and assigns a rider
  -> Rider is notified, checks the destination, sends the final bill (suggested ±₵3)
  -> Customer is notified of the bill -> Rider picks up, delivers, collects cash
  -> Customer confirms receipt -> order completed (stays locked)
```

## Technical details
- Database (one migration, following the grants and row-level security rules):
  - `store_riders` (store_id, rider_user_id, status invited/active/removed, invited_by, timestamps), unique per store and rider. Owners manage their store's rows; riders read their own rows and accept or decline them.
  - `orders`: add `assigned_rider_id`, `suggested_delivery_fee`, `final_delivery_fee`, `delivery_billed_at`, `delivery_payment_method` default 'cash'. Existing `delivery_fee` stays at 0 for new orders, so totals charged online are goods only.
  - `rider_subscriptions` for weekly periods (7 days, ₵50, kept in `platform_settings` as `rider_weekly_fee`), or `delivery_subscriptions` reused with a period column. `has_active_rider_subscription` is updated to match.
  - Security-definer functions: `invite_rider(store_id, email_or_phone)` (owner check, looks up an existing profile), `respond_rider_invite`, `assign_order_rider(order_id, rider_id)` (owner check, the rider must be active for that store with an active subscription), and `bill_delivery(order_id, fee)` (assigned-rider check, enforces suggested ±3 and ≥0, computes the suggestion on the server).
  - `compute_delivery_fee` is replaced by the new formula. It's used only for the estimate.
  - Rider row-level security: riders see only orders assigned to them. The old open-pool delivery policies are dropped.
- Edge functions: `initialize-payment` stops adding a delivery fee and blocks delivery when the store has it switched off. `initialize-delivery-subscription` moves to weekly ₵50. `payout-delivery` and the rider credit in payment finalization are retired. Cancellation refunds cover goods only.
- Frontend: Store Settings toggle and My Riders section, an assign-rider control in the seller order details, `DeliveryOption`/`Cart` showing the estimate and the pickup-only state, `DeliveryDashboard` rebuilt around assigned orders, billing and the weekly subscription, and the admin rider-applications page removed from navigation.
- Notifications (in-app plus push): invite, assignment, bill sent to the customer, subscription expiring or lapsed.
- Tests: fee formula (1 km = ₵12, 5 km = ₵20), the ±₵3 bound, the inactive rider assignment block and the pickup-only rule when delivery is off.
- Memory updates: the old delivery-zones, multi-store pricing, proximity sorting and rider-payout memories are marked superseded.
