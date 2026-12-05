# Variant selection
# Rider payment activation
- [ ] Fix weekly subscription activation and prevent false success responses.
- [ ] Recover verified paid rider subscriptions and validate activation without another charge.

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
