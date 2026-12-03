# In-store POS for shop owners

## What the shop owner gets
- An **Open POS** button at the top of the My Store page (Seller Dashboard), shown only to the store owner. The POS page itself also refuses anyone who isn't the owner of that store.
- **POS screen** (works on phone and desktop):
  - Product search and grid of the store's active products with live stock; out-of-stock items can't be added.
  - Products with colours/sizes ask which variant before adding, and use that variant's stock.
  - Cart with quantity +/−, remove, optional discount (₵ or %), automatic subtotal, discount and total.
  - Payment method: Cash, Mobile Money or Card (recorded only — money is handled at the counter), amount received and change due for cash.
  - Optional customer name and phone.
  - **Complete sale** button.
- **Invoice / receipt** after each sale: store name and logo, receipt number, date, items, variant, totals, payment method. Actions: Print, Download PDF, Share (phone share sheet / WhatsApp with the receipt text and PDF).
- **POS sales history** tab inside the POS: today's sales, totals, and reopen/reshare any receipt.

## Stock and dashboard updates
- Completing a sale lowers product (and variant) stock immediately in one server step, so online shoppers see the new stock straight away. If stock ran out in the meantime (e.g. an online order just took it), the sale is stopped and the owner is told which item.
- Low-stock / out-of-stock alerts keep working as now.
- The dashboard's revenue and sales figures include POS sales, with a split shown: "Online" vs "In-store".
- POS sales do **not** touch the wallet or platform commission (the cash is already in the shop's hands), and they don't appear in the online Orders tab or to delivery riders.

## Technical details
- New tables (with grants + RLS, owner-only via `stores.user_id = auth.uid()`, admins can read):
  - `pos_sales`: store_id, seller_id, receipt_number (per-store sequence), subtotal, discount, total, payment_method, amount_received, change_due, customer_name, customer_phone, created_at.
  - `pos_sale_items`: sale_id, product_id, variant_id, name/colour/size/material snapshot, unit_price, quantity, line_total.
- Security-definer RPC `create_pos_sale(_store_id, _items jsonb, _discount, _payment_method, _amount_received, _customer_name, _customer_phone)`: checks ownership, locks rows (`FOR UPDATE`), takes prices from the database, validates stock, decrements `products.stock` / `product_variants.stock`, increments `stores.total_sales`, inserts sale + items, returns receipt. Clients can't insert into the tables directly.
- New route `/seller/pos` (lazy-loaded), components under `src/components/pos/` (ProductGrid, Cart, CheckoutPanel, Receipt, SalesHistory).
- PDF via `jspdf`; sharing via Web Share API with WhatsApp link fallback.
- `Analytics.tsx` gets POS totals from `pos_sales` and adds them to revenue; realtime refresh of product stock on the POS and storefront after a sale.
- Small test for the total/discount/change calculation.

## Optional ideas
- Barcode/SKU scanning with the phone camera.
- Staff cashier accounts with limited access.
