# Barcode scanning for POS and product upload

Yes, this is possible. The phone's camera can read the barcodes already printed on most packaged goods, so no extra equipment is needed.

## What shop owners will get

### 1. A barcode on every product and variety
- The product form gets a **Barcode** field with a **Scan** button beside it. Tapping Scan opens the camera; pointing it at the pack fills the code in. The code can also be typed by hand.
- Each variety (for example Red / Large) gets its own Barcode field and Scan button, because different sizes and colours usually carry different codes.
- Barcodes are optional. Products without one keep working exactly as today.
- Two items in the same shop cannot share a barcode. If an owner scans a code already used, the form names the item that has it and does not save.
- Restaurant dishes do not get the field, since plates carry no barcode.

### 2. Scanning in the POS
- A **Scan** button sits next to the POS search box. It opens a camera view that stays open, so the owner can scan item after item.
- Each scan adds one of that item to the sale, with a short beep and vibration. Scanning the same item again raises its quantity.
- A variety's barcode adds that exact variety, skipping the "Choose variant" step.
- The same code is ignored for about 1.5 seconds after a scan, so holding the camera still does not add an item twice.
- If the code is unknown, the scanner says "No product with this barcode" and keeps scanning. If the item is out of stock or the quantity in the sale has reached the stock, it says so and adds nothing.
- Typing or pasting a barcode into the search box also finds the item, which means a plug-in or Bluetooth scanner works too.
- Completing the sale, receipts, stock deduction and totals are unchanged.

```text
Product form                         POS
+---------------------------+        +------------------------------+
| Name, price, stock ...    |        | [ Search products... ] [Scan]|
| Barcode [__________][Scan]|        +------------------------------+
| Varieties                 |        |  camera view (stays open)    |
|  Red / L   [______][Scan] |        |  "Added: Milo 400g  x2"      |
|  Blue / M  [______][Scan] |        +------------------------------+
+---------------------------+        | Sale: Milo 400g  x2  ...     |
                                     +------------------------------+
```

## Build order
1. Add barcode storage for products and varieties, with the one-code-per-shop rule.
2. Build one shared camera scanner used by both screens.
3. Add the Barcode field and Scan button to the product form and to each variety row; save and load the codes.
4. Add the Scan button and barcode lookup to the POS.
5. Check on a phone-sized screen: scanning adds to the sale, repeated scans raise quantity, unknown and out-of-stock codes are refused, duplicate codes are rejected in the form.

## Technical details
- Schema: nullable `barcode text` on `products` and `product_variants`, trimmed, empty stored as null, max 64 characters. `product_variants` has no `store_id`, so uniqueness within a shop is enforced by a trigger on both tables that checks the other products and varieties of the same store, plus an index on each `barcode` column. No existing access rules change.
- `create_pos_sale` is not touched: scanning only resolves a code to the `product_id` / `variant_id` the POS already sends, so the idempotent, owner-checked sale path stays as is.
- Scanner: one `BarcodeScanner` dialog component using the camera through `getUserMedia` (rear camera), reading EAN-13, EAN-8, UPC-A, UPC-E, Code 128, Code 39 and QR with the browser's built-in `BarcodeDetector`, and the `barcode-detector` package as a fallback where the browser lacks it (iPhone Safari). The camera stream stops when the dialog closes.
- POS lookup is done in memory against the products already loaded (`SellerPOS.tsx` selects `barcode` on products and varieties); the existing search filter also matches barcode.
- Product form: `ProductForm.tsx`, `VariantBuilder.tsx`, `ProductVariantInput`, `variantCombos` and the save path in `useStore.ts` carry `barcode`.
- Tests: a unit test for the code-to-sale-line lookup and the repeat-scan guard, and a rollback-only SQL check for the per-shop uniqueness rule.
- Installed Android app: the camera needs the `CAMERA` permission in the Android manifest, which lives outside this project; the installed-web-app and browser versions need no change beyond the user allowing the camera.

## Optional ideas
- Scan-to-restock: scan an item in My Store to add stock.
- Print barcode labels for items that have none.
