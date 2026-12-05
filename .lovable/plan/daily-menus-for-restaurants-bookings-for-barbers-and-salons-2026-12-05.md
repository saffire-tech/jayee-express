# Daily menus for restaurants, bookings for barbers and salons

## 1. Shop type
- Shop settings gain a type: Regular shop, Restaurant or Service (barber/salon). Existing shops stay Regular.
- The "My Store" page shows the tools for the shop's type.

## 2. Restaurant daily menus
- Owner builds a weekly menu: for each day (Mon–Sun) adds one or more dishes, each with photo, name, description, price and an optional daily limit.
- Owner can mark a dish sold out for today.
- Shop page shows a day picker opening on today; customers can choose today or another day this week (pre-order).
- Customers add dishes to the cart with the chosen day; checkout, pickup/delivery, in-app or direct MoMo payment work as they do now.
- Order details show "For: Tuesday 9 Dec" to seller and buyer; seller orders list can filter by menu day.

## 3. Barber and salon bookings
- Owner lists services (e.g. Haircut, Braids) with price, duration and deposit amount.
- Owner sets opening hours and turns on Live queue, Time slots, or both.
- Live queue: customer joins today's queue and gets a number.
- Time slots: customer picks an open time (from hours and service length).
- Booking is confirmed only after the deposit is paid. The deposit is never refunded: if the customer cancels or doesn't show up, the shop keeps it. The rest is paid at the shop.
- Customer booking screen shows live: their number, how many people are ahead, and status.
- Owner queue screen: today's bookings in order, with Call next, Mark served, Mark no-show buttons.
- When the owner calls a customer, people who are now next or two away get a push/in-app notification saying "Time to leave".

## 4. Safety
- Only the owner manages menus, services and the queue; customers see only their own booking details.
- Queue numbers, slot capacity and deposit confirmation are decided by the server, so two people cannot take the same slot or number.

## Technical details
- `stores.store_type` text ('retail' | 'restaurant' | 'service'), default 'retail', owner-editable.
- `menu_items` (store_id, weekday 0–6, name, description, image_url, price, daily_limit, is_active) plus `menu_item_soldout(menu_item_id, date)`.
- `cart_items`/`order_items` gain `menu_item_id`, `menu_date`; `create_direct_orders` and online order creation validate weekday match, date within 7 days, limit.
- `services` (store_id, name, price, duration_min, deposit, is_active); `service_settings` (store_id, opening hours jsonb, queue_enabled, slots_enabled).
- `bookings` (store_id, service_id, customer_id, kind queue|slot, booking_date, slot_start, queue_number, status pending_deposit|waiting|called|served|no_show|cancelled, deposit_amount, payment_reference).
- RPCs: `create_booking` (assigns number/slot atomically), `call_next_booking`, `mark_booking`; deposit via Paystack `initialize-payment` kind='booking_deposit' and `finalize` in verify/webhook; deposit credits shop wallet, no refund path.
- Realtime on `bookings` for live position (subscription in useEffect with cleanup); notifications through existing `send-push-notification`, text built server-side.
- RLS + GRANTs on every new table; extend `tests/security-hardening.sql` and add booking/menu tests (no-double-slot, weekday validation, deposit non-refundable).
- Shops with in-app payment off: deposit still collected in-app (needed to hold the place) — confirm during build.
