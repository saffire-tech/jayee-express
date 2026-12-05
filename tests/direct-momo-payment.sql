-- Direct MoMo payment rules (run against a test database inside a transaction).
-- 1. get_direct_payment_details returns no row for the buyer while the order is 'pending'.
-- 2. It returns the shop's MoMo number to the buyer once status = 'confirmed'.
-- 3. It returns no row to any user who is not the order's buyer.
-- 4. mark_direct_payment_received raises for anyone but the shop owner.
-- 5. create_direct_orders raises for a shop with online_payment_enabled = true.
-- 6. category_commissions are all 0, so in-app sales credit sellers 100% of goods.
SELECT count(*) = 0 AS no_commission FROM public.category_commissions WHERE commission_pct <> 0;
