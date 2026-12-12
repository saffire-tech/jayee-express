# Easier product options for shop owners

## What changes for shop owners
Today the "Product Specifications & Variations" box shows six empty boxes at once (colour, size, material, stock, price, picture) plus a description, and owners must type every combination one by one. It becomes a simple 3-step builder:

1. **Pick what changes** — tap chips: "Colour", "Size", or both (material stays available under "More options").
2. **Type the choices** — e.g. Colours: Black, White; Sizes: 40, 41, 42. Each choice becomes a removable tag (type and press Enter or tap Add). Quick-pick buttons for common sizes (S, M, L, XL; 38–45 shoe sizes).
3. **Review the table** — the app makes every combination automatically (Black·40, Black·41 …). Each row has stock (prefilled from one "Same stock for all" box), optional price (blank = main product price), and an optional picture. A "Same price for all" box fills every row at once; rows can be switched off if a combination isn't sold.

- Colour pictures: one picture per colour applies to all its sizes, instead of uploading for each row.
- Optional description per row moves behind a small "Add note" link.
- Editing an existing product loads current options into the table; nothing already saved is lost.
- Plain-language labels: "Options (colour, size)" instead of "Specifications & Variations".
- Restaurant "Food varieties" stay as they are.

## Technical details
- New `src/components/seller/VariantBuilder.tsx` producing the same `ProductVariantInput[]`; `ProductForm.tsx` swaps the old block for it. No database change, same `product_variants` columns.
- Pure helper `src/lib/variantCombos.ts` (cartesian combos, merge with existing rows by colour+size so stock/price/images survive edits) with Vitest tests: 2 colours × 3 sizes = 6 rows; editing keeps existing stock; disabled rows are not saved.
- Loading existing variants with unusual combinations (material set) still shows them as rows.
- Check the form on a phone-sized screen with a stubbed form harness.
