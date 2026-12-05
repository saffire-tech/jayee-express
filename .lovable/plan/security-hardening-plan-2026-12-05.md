# Security hardening plan

The quick scan and deep scan together reported about 50 issues (6 critical). The fixes are grouped below by risk. Nothing changes how the app looks.

## 1. Critical: lock down the email queue
Anyone, even signed out, can read, add, reroute or delete queued emails (sign-up links, password resets, order mails).
- Allow only the server (not visitors or signed-in users) to run the queue helpers: enqueue, read batch, delete, move to dead-letter.

## 2. Critical: private money and contact data
- Wallet balance check: only the owner (or an admin) can see their own balance.
- Order contact details: block signed-out callers. Only the buyer, the shop owner or the currently active rider of that shop can see them.
- Maintenance-page file storage: keep public viewing of the images, but block listing the folder and block uploads/changes by non-admins.

## 3. Stop users from editing fields they should not control
- Stores: owners can no longer set "verified", "featured", "suspended", subscription expiry, product limit, fee or plan themselves. Only admins or payment flows can.
- Profiles: users can no longer clear their own suspension.
- Community locations: popularity count can only change through the app's normal "used" action, once per user per location.
- Product limit: enforce the plan's product limit when adding products.

## 4. Delivery and payout loopholes
- Removed riders lose access straight away: no billing, no order details, no customer contacts.
- Buyers can no longer release rider earnings directly. Earnings are credited only when the buyer confirms delivery inside the normal order flow, and only once.
- Payouts CSV export: neutralise values that start with = + - @ so spreadsheets cannot run them as formulas.

## 5. Hidden shops and products stay hidden
- Checkout (online and direct MoMo) and the delivery estimate only accept shops a buyer can actually see (approved, subscribed, same city).
- Link preview pages only show products, shops and links that are publicly visible.
- Product search in the AI assistant tools: clean the search text before filtering.

## 6. Notifications cannot be faked
- Push and email notifications use text built by the server from the real message or order, not text the sender typed.
- Remove customer emails and push addresses from server logs.

## 7. Smaller privacy checks
- Role, rider-subscription and "has purchased" checks only answer about the signed-in user (admins exempt).
- View counters: one count per visitor session, not unlimited.
- Rider ID document links expire in 5 minutes instead of 1 hour.
- Turn on leaked-password protection for sign-ups (a setting you switch on in your Supabase sign-in settings; I'll give the exact steps).

## Accepted as intended (marked as reviewed, not changed)
- Help articles, reviews, shop reviews and public profile names stay readable by everyone, because the shop pages need them.

## Checking the app still works
- Run the existing tests (POS, delivery fee) and add a test for each rule in sections 2–4.
- Rerun the quick and deep scans and confirm the issues are gone.
- In the preview, as a buyer, seller and rider: browse, add to cart, check out (online and direct MoMo), POS sale, assign rider, bill delivery, messaging, notifications, admin pages.

## Technical details
- Migrations: REVOKE EXECUTE ... FROM public, anon, authenticated on enqueue_email, read_email_batch, delete_email, move_to_dlq; GRANT to service_role.
- wallet_cleared_balance, has_role (used in RLS, so keep callable but restrict ad-hoc probing via wrapper is_admin()/has_my_role), has_active_rider_subscription, has_purchased_*: add `_user_id = auth.uid() OR has_role(auth.uid(),'admin')` guard where not used by policies; for has_role, revoke from anon only and keep for authenticated since policies need it (documented as accepted).
- get_order_contact: `IF auth.uid() IS NULL THEN RAISE` and require active store_riders row for riders. Same active-membership check in bill_delivery and rider SELECT policies on orders/order_items.
- BEFORE UPDATE/INSERT triggers on stores and profiles resetting protected columns unless has_role admin or service_role; community_locations trigger locking usage_count; bump_location_usage deduped via a small per-user table.
- enforce_store_product_limit: count active products vs product_limit.
- compute_delivery_fee, create_direct_orders, initialize-payment: filter stores by the same visibility predicate as the "Stores visible by city" policy.
- Delivery payout edge function/RPC: require order status transition to completed in the same transaction, idempotent on delivery_payout_status.
- og-redirect: apply visibility filters to product/store/web-service lookups. MCP search: escape `,()` in the `.or()` text.
- send-push-notification / send-email-notification: build title/body from DB rows by message_id/order_id; drop PII console.log lines in send-transactional-email and push helper.
- Storage: replace the maintenance-assets SELECT policy with read-by-path only; uploads admin-only.
- Mark each fixed finding fixed; propose ignoring the public-read table findings.
