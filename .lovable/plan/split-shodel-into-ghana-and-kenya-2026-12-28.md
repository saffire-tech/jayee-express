# Split Shodel into Ghana and Kenya

## What you will get

- Every account belongs to one country, Ghana or Kenya, chosen once and then locked.
- People in one country never see shops, products, services, orders or riders from the other.
- Ghana keeps cedis (₵) and everything it does today. Kenya uses Kenyan shillings (KSh) for every price, total, receipt and fee.
- Kenyan customers pay each shop directly by Kenyan mobile money; Kenyan shops and riders pay their Shodel fees by debit or credit card.
- All other features are the same in both countries, on the website and in the mobile app.

## Decisions from your answers

| Topic | Ghana | Kenya |
|---|---|---|
| Currency | ₵ | KSh |
| Customer pays shop | In-app payment or direct MoMo, per shop (as today) | Direct to the shop's M-Pesa or Airtel Money number only |
| Mobile money choices | MTN, Telecel, AirtelTigo | M-Pesa, Airtel Money |
| Shop and rider fees to Shodel | In-app, MoMo or card (as today) | Card only, through your existing Paystack account |
| Cities | Accra | All cities and towns, no split inside Kenya |
| SCS Corner | As today | Not available |

## Steps

### 1. Country on every account, locked
- Add a country to profiles, shops, orders and areas. All 8 existing accounts, 4 shops and 5 orders become Ghana.
- A person can set their country only while it is empty; after that only an admin can change it. This is enforced in the database, not just on screen.
- A shop takes its owner's country when created and an order takes its shop's country; neither can be changed.

### 2. Asking for the country
- Sign-up (website and mobile app): a required Ghana/Kenya choice with a clear "this cannot be changed later" note.
- People who join with Google, or accounts with no country yet, get a one-time "Choose your country" screen before they can continue.
- Profile (website) and Account (mobile app) show the country as a locked, read-only line.
- Visitors who are not signed in pick a country once on their device so they browse only that country's shops; signing in replaces it with their locked country.

### 3. Keeping the two countries apart
- The existing shop-visibility rule gains a country match, so products, services, search, recommendations, featured sections and share-link previews follow it.
- The cart refuses products from the other country; riders can only be invited by and work for shops in their own country.
- Today the website quietly sets every account's city to Accra. That will apply to Ghana only. Kenyan accounts pick their town from a list of Kenyan counties and towns, used for addresses and delivery, not for hiding shops.
- Admin screens get a Ghana/Kenya filter, and money totals are shown per currency and never added together.

### 4. Currency
- One shared money formatter, driven by the shop's country, replaces the cedi sign written into about 60 files (product cards, cart, checkout, orders, POS and receipts, seller dashboard, wallet, bookings, emails, push messages, link previews, mobile app screens).
- Kenyan shops enter prices in KSh; no conversion between currencies anywhere.

### 5. Kenyan customer payments
- Kenyan shops are fixed to direct payment: the in-app payment switch is hidden for them and the server refuses in-app payment for Kenyan shops.
- Shop payment settings offer M-Pesa and Airtel Money for Kenyan shops; the buyer's payment card shows those names and the amount in KSh. The number is still revealed only after the shop confirms the order, and the shop still marks it paid.
- Because nothing is collected in-app in Kenya, Kenyan service bookings carry no deposit for now, and Kenyan shops have no wallet earnings to withdraw.

### 6. Kenyan shop and rider fees
- Shop monthly fee (set per shop by you, as today) and rider weekly fee are entered in KSh for Kenya; the rider fee gets its own Kenya setting in the admin dashboard.
- Payment is card only, into your current Paystack account.
- First step of the build: confirm whether your Paystack account accepts shillings. If it does, cards are charged in KSh. If it only accepts cedis, the card is charged the cedi equivalent using an exchange rate you set in the admin dashboard, and the payer sees both amounts before paying.

### 7. Kenyan delivery fee
- The suggested rider fee formula gets Kenya values, editable by you. Starting values, to be replaced with yours: KSh 100 for the first km, KSh 20 for each extra km, rider may adjust by KSh 30. Ghana stays ₵12 + ₵2/km ± ₵3.

### 8. Mobile app
- Same country step at sign-up, locked country on the Account tab, KSh prices, Kenyan towns in the area picker, and direct M-Pesa/Airtel Money at checkout for Kenyan shops.
- Changes to the app's server connections only add information, so already-installed versions keep working and are treated as Ghana.

### 9. Checks
- Database checks: country cannot be changed after it is set; a Kenyan account cannot read, cart or order from a Ghanaian shop and the reverse; in-app payment is refused for Kenyan shops.
- Money formatting tests for both currencies; sign-up and browsing checked on the website and in the mobile app preview for both countries.

## Not included
- In-app M-Pesa payments from customers (needs a Paystack account registered in Kenya; can be added later).
- SCS Corner in Kenya.
- Stage 3 of the mobile app (messages, bookings, notifications, help) resumes after this.

## Technical details
- Columns: `profiles.country` (nullable, `GH`/`KE`), `stores.country`, `orders.country`, `locations.country`; backfill `GH`. Replace the city CHECKs on profiles/stores/orders/locations (currently Tamale/Wa/Accra) with country-aware checks.
- `protect_profile_columns`: for end users keep `OLD.country` once non-null. `protect_store_columns`: country immutable. `set_order_city` also stamps country. `handle_new_user` reads `country` from sign-up metadata.
- `current_user_country()` helper; `store_visible_to_caller` adds the country match; `enforce_cart_city`, `invite_rider`, `create_direct_orders`, `compute_delivery_fee`, `delivery_fee_for_km` become country-aware. Signed-out callers have no country in the database, so their filter is applied in queries and in the public API routes.
- Trigger forces `stores.online_payment_enabled = false` and `services.deposit = 0` for `KE`; `initialize-payment`, `initialize-booking-deposit` reject `KE` shops.
- `initialize-store-subscription`, `initialize-subscription`, `initialize-delivery-subscription`: for `KE`, `channels: ['card']` and currency from the verified account capability; `payment_attempts.currency` already exists and verification already compares currencies for rider payments, extended to shop fees.
- `platform_settings`: `rider_weekly_fee_ke`, `delivery_fee_ke_*`, optional `kes_per_ghs`.
- Shared `src/lib/money.ts` (`formatMoney(amount, country)`), used by web, edge functions' templates and `expo/lib/format.ts`; API schemas gain `country`/`currency` fields; `app-info` returns countries; `me` PATCH accepts country once.
- Update `tests/security-hardening.sql`, project memory (country split, Kenya payment rules) and `AGENTS.md`.
