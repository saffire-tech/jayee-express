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
- Finalize rider payments through the service-role-only `finalize_rider_subscription` RPC after provider verification; it atomically saves access and payment success, serializes renewals, and uses the captured amount rather than today's fee. Why: failed weekly inserts must never appear activated or lose paid access.
- Manage rider renewal prices through `platform_settings.rider_weekly_fee` in the admin dashboard, preserving admin-only writes and signed-in fee reads; riders subscribe with cleanup for price updates. Why: displayed and charged fees must match without changing already captured payments.

# Shop payment choice
- `stores.online_payment_enabled=false` shops are paid directly by MoMo: create orders only via `create_direct_orders`, reveal the number only via `get_direct_payment_details` (buyer + confirmed), mark paid only via `mark_direct_payment_received` (owner); `initialize-payment` rejects such shops. Why: the payout number must never leak before confirmation and payment state is server-owned.
- Commission is off (all `category_commissions` = 0); keep the ledger code for history rather than removing it. Why: platform revenue is subscriptions only.

# Security hardening
- Store columns (verification, featured, suspension, subscription, plan, fee, product limit, counters) and `profiles.is_suspended` are locked by SECURITY INVOKER triggers for end-user callers; change them only via admin, service role or SECURITY DEFINER code. Why: owners could self-verify or self-unsuspend.
- Email queue RPCs (`enqueue_email`, `read_email_batch`, `delete_email`, `move_to_dlq`) are service_role only. Why: anon could read/delete auth mail.
- Rider access to orders, contacts and billing requires an active `store_riders` row (`is_active_store_rider`). Why: removed riders kept access.
- Checkout/delivery-estimate RPCs and edge functions accept only stores visible to the buyer (`store_visible_to_caller` / same predicate in `initialize-payment`).
- Push/email notification text for user-initiated sends is built server-side from DB rows; never log recipient emails or push endpoints.
- Security regression checks live in `tests/security-hardening.sql` (run via the migration tool; rolls back).

# Daily menus and bookings
- Product food orders default to today's Accra date when on-menu; otherwise require an available date within today..+6, preserving that date through variant selection. Why: today's orders need no redundant day choice.
- Menu dishes are products with `menu_days` (ISO weekdays); `cart_items`/`order_items.menu_date` are validated by the `validate_menu_date` trigger (today..+6, weekday match). Why: one check covers cart, online and direct-MoMo checkout.
- Bookings change only via `create_booking`/`confirm_booking`(service_role, from payment-finalize kind `booking_deposit`)/`call_next_booking`/`mark_booking`/`cancel_my_booking`. Why: numbers, slot capacity and deposits must be server-decided.
- Booking deposits credit the shop wallet and have no refund path. Booking push text is built server-side in `send-push-notification` (type `booking`).
- DB checks: `tests/bookings-menus.sql` (run via the migration tool; rolls back).

# Share links
- Prepare receipt PDF files before sharing; load CDN store logos through the authenticated, host-restricted `getReceiptLogo` server function. Why: native sharing needs fresh user activation and the image CDN lacks export CORS headers.
- Shared/canonical links always use `PUBLIC_SITE_URL` (`src/lib/siteUrl.ts`) + `/products/<slug>`, `/store/<slug>`, `/service/<id>`; never the backend function URL. Why: owners want clean links on their own domain.
- Link-preview bots get OG HTML through user-agent rewrites in `vercel.json` to `og-redirect`; keep those rules above the SPA fallback. Product slugs are set once by trigger and never change on rename, so shared links stay valid.
- Restaurant dishes are always category "Food" and untracked: product and variety stock = `UNTRACKED_STOCK` (`src/lib/menuDays.ts`). Varieties store the name in `color` and Small/Medium/Large in `size`. Listing queries hide menu dishes off their menu day with `onMenuTodayFilter()` (Accra = UTC). Why: owners don't count plates and customers should only see today's dishes.

# SCS corner
- SCS orders use `reserve_scs_order` and `finish_scs_order` only; normal cart/payment paths must reject them. Why: daily caps, codes, serving choices and the online charge must be atomic.
- Gate SCS access on server-verified SMSH membership, exclude SCS from public catalog feeds, and send pickup alerts from the protected event queue. Why: browser-only gates and sends fail when the app is closed.

# Barcode catalog saves
- Save owner product/variety changes through `save_catalog_product`, preserving unchanged variety IDs and rejecting duplicate shop barcodes atomically. Why: barcode rejection must not leave a half-saved product or delete its existing varieties.

# Phone app
- The phone app lives in `expo/` and reads and writes only through zod-declared operations under `src/routes/api/public/`, called via the generated `expo/lib/api.gen.ts`; keep shared schemas in `src/lib/api-schemas/`. Why: installed builds depend on these contracts, so direct table calls from the phone break on schema changes.
- Phone checkout, payment checks and cancellations call the existing `initialize-payment`, `verify-payment`, `cancel-order-refund` functions and order RPCs from the API routes as the caller; never re-implement payment or refund logic there. Why: one payment path keeps charges, refunds and stock rules identical on web and phone.

