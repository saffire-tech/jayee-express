# 3 products per row on phones (Jumia-style)

## What changes
On phone screens, the homepage product sections and the Products page show 3 compact cards per row, like Jumia Ghana:
- Tighter spacing between cards (about 6–8px), small rounded corners, light border, white card.
- Square photo on top, filling the card.
- Product name in small text, up to 2 lines.
- Price bold and prominent in ₵ just under the name.
- On phones, hide the extras that crowd small cards: category chip, view count, shop area line, long descriptions. Keep the heart button small in the corner.
- Shop name kept as one small grey line.
- Tablet and desktop layouts stay as they are.

## Where
- Homepage: suggested/Trending Now grid, category results, Featured products.
- Products page grid.
- Matching loading placeholders so the page doesn't jump.
- Similar products on a product page also go to 3 per row on phones for consistency.

## Technical details
- `src/pages/Products.tsx`: replace `flex flex-wrap` + `w-[calc(50%-6px)]` with `grid grid-cols-3 gap-1.5 sm:grid-cols-2 sm:gap-4 ...`; card padding `p-1.5 sm:p-3`, name `text-[11px] sm:text-sm line-clamp-2`, price `text-xs sm:text-base font-bold`; chips/views `hidden sm:flex`.
- `src/components/sections/RecommendedProducts.tsx`, `FeaturedProducts.tsx`, `SimilarProducts.tsx`: `grid-cols-3` on mobile with the same compact card classes.
- `src/components/ui/skeletons.tsx`: product grid skeletons to `grid-cols-3` on mobile.
- Check at 375px width in the browser: 3 cards per row, no text overflow.
