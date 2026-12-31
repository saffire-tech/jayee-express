# Food order dates
- [x] Automatically select today's Accra date for available dishes; show valid dates otherwise.
- [x] Preserve the food date when choosing a required variety.
- [x] Verify 12 date tests and product-page today/future date choices on phone size.
- [ ] Verify a real food order in the signed-in cart (owner/buyer sign-in unavailable).

# Receipt sharing
- [x] Remove the seller WhatsApp Status option at the owner's request.
- [x] Load store logos for PDF embedding and share PDF files instead of text.
- [x] Verify PDF download, both embedded logos, file-only sharing and download fallback with simulated receipt data; 74 regression tests pass.
- [ ] Verify the signed-in logo request and attach the receipt in WhatsApp on the owner's phone (requires owner session and device).

# Admin rider fee
- [x] Replace unused plan controls with the current weekly rider fee and a save action.
- [x] Allow signed-in fee reads while retaining admin-only writes and live rider price updates.
- [x] Validate saving and fee permissions with rollback tests and seven passing fee tests.
- [ ] Verify the admin save on screen (signed-in access unavailable for external Supabase).

# Rider payment activation
- [x] Fix weekly subscription activation and prevent false success responses.
- [x] Recover both Paystack-verified paid weeks and validate active access without another charge.
- [ ] Verify the restored Active badge in the signed-in rider dashboard (external Supabase sign-in unavailable).

# Variant selection
- [x] Require explicit variant selection across add-to-cart and checkout.
- [x] Preserve selected variant through payment and show it in seller order details.
- [ ] Not tested end to end with a real payment (needs a signed-in buyer and a paid order).

# In-store POS
- [x] Add owner-only POS entry and transactional sales storage.
- [x] Protect shared inventory and sale retries; record counter payments separately.
- [x] Finish receipt printing, PDF sharing, and live dashboard totals.
- [x] Validate calculations, access checks, and inventory transaction tests.
- [ ] Verify an owner completes a sale and reads receipt, stock, and revenue back (owner sign-in unavailable).

# SCS corner
- [x] Add protected SMSH verification, private shop access, atomic daily codes and four-plate ordering rules.
- [x] Add store-only ordering, Paystack plus 3% and manual MoMo references, seller totals and completion alerts.
- [x] Run 51 unit tests, rollback SCS transaction checks, signed-out access and stubbed mobile/desktop ordering checks; deploy functions.
- [ ] Verify a real Paystack charge and pickup email/push on customer devices (requires customer session and payment).

- [ ] Remove the fixture-dependent rollback SCS test from managed migration history before a fresh database replay (protected migration history requires a supported repair mechanism).

# Storefront, media & reviews
- [x] Display store page products in 3 columns on mobile matching the products page.
- [x] Remove video controls on product pages and allow swiping/arrows between video and pictures.
- [x] Scroll to the top on page navigation.
- [x] Allow customers who purchased a product (paid online, direct MoMo, or completed) to leave and update reviews from the product page and purchase history.

# Barcode POS
- [x] Make scan sounds mandatory with no in-app mute control; simplify phone POS to typed suggestions.
- [ ] Verify mandatory scan audio, phone suggestions and unchanged desktop browsing.
- [x] Store optional, shop-unique product and variety barcodes with safe product saves.
- [x] Add shared phone scanner to product upload, varieties and POS.
- [x] Verify barcode lookup, repeat guard, stock limits and duplicate-code rejection (64 unit tests, rollback SQL checks, simulated Code128 camera at phone/desktop sizes).
- [ ] Test physical phone camera scanning and a signed-in owner sale (requires owner's device; external Supabase sign-in unavailable).

# TanStack Start upgrade
- [x] Carry over page structure, brand styles, metadata and custom commands.
- [x] Verify admin and maintenance access gates against the original pages.
- [x] Repair strict typing and updated-library compatibility errors.
- [x] Classify all 31 behind-the-scenes services; move the new-device alert and receipt-logo services into the app; finish the upgrade metadata switch.
- [x] Fix the install page, home-page loading mismatch and saved-data warning; 38 pages load, 77 tests pass.
- [ ] Move the remaining app-only services (recommendations, uploads, order emails, withdrawals, payouts) when the owner asks; payment, webhook, scheduled and email-system services stay where they are.
- [ ] Add the server keys (image storage, email, database service key) to the external hosting for jayeeexpress.com before deploying the upgrade there (requires the owner's hosting access).
- [ ] Build the Android app now that the project supports it (next request).
- [ ] Verify real sign-in, payments, notifications and the external-domain deployment (requires user accounts and hosting access).
- [ ] Re-integrate the custom service worker for returning installed users before deploying the upgrade.

## Android app
- [x] Add the Android app with product and shop browsing on the shared catalogue
- [x] Stage 1: sign-in, sign-up, password reset, city choice, profile, privacy policy, terms and account deletion in the app (deletion erases personal details, keeps order records)
- [x] Address account safety review: disable deleted sellers' products/services, clear shop contacts/payout details and rider applications, and explicitly erase identity metadata; regression coverage added.
- [ ] Check Stage 1 while signed in: sign-in, city, profile edits and account deletion (needs a real account; only signed-out screens were checked)
- [ ] Google sign-in in the app (website has it; the app is email and password only for now)
- [ ] Public account-deletion page on the website (Google Play asks for its address at submission)
- [x] Stage 2: cart, product options and menu days, pickup or delivery, in-app and direct MoMo checkout, orders, cancelling within 15 minutes, confirming receipt and writing a review
- [x] Address checkout safety review: re-check saved meal dates against the current Accra ordering window and menu before starting payment; retain the line for removal or date replacement.
- [ ] Check Stage 2 while signed in: add to cart, checkout both ways, pay, cancel, confirm receipt, review (needs a real account; signed-in checks are not available for this project's backend)
- [ ] Other buyers' reviews on product pages in the app (needs report and block controls for the stores)
- [ ] Stage 3: messages, bookings, notifications and help in the app
- [ ] Seller and rider tools in the app (admin dashboard and SCS Corner stay website-only for now)
- [ ] Publish the website so installed builds reach the new listings, then test on an Android phone
- [ ] Play Store listing, privacy and account-deletion pages
- [ ] Phone app bottom bar: Products, Services, Cart, Orders (ongoing only), Menu (account and settings)
