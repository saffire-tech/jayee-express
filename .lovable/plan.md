# Home recommendations, endless products page, photo swiping

## What changes
1. **Homepage suggestions show 30 products** instead of 8 ("Suggested for you" and "Trending Now"), still only today's dishes for restaurants.
2. **Products page scrolls endlessly**: the page 1/2/3 buttons go away; more products load automatically as the customer scrolls down, with a small loading row at the bottom and "You've seen everything" at the end. Search, category, area and sort still work and start again from the top.
3. **Swiping product photos works**: swiping left/right on the product page moves to the next/previous picture, the dots/thumbnails follow, and a chosen colour's picture no longer blocks swiping through the other photos.

## Technical details
- `src/components/sections/RecommendedProducts.tsx`: fallback query `.limit(8)` → 30, `slice(0, 8)` → 30. `supabase/functions/get-recommendations/index.ts`: AI prompt max 8 → 30 and the three `slice(0, 8)` → 30; redeploy.
- `src/pages/Products.tsx`: remove Pagination UI and `page` URL param; keep the existing filtered/sorted list and show `visibleCount` items (start 24, +24) with an `IntersectionObserver` sentinel; reset `visibleCount` when filters change.
- `src/pages/ProductDetail.tsx` swipe: on phones both touch and pointer events fire, so each swipe advances twice (with 2 photos it lands back on the same one). Use pointer events only (ignore duplicate touch handlers), add `pointercancel` reset. `displayedImage` currently prefers `selectedVariant.image_url` over the gallery index; on swipe clear the variant-image override so the gallery picture shows.
- Verify: Playwright at 393px — homepage count up to 30, products page loads more on scroll with no page buttons, simulated swipe changes the picture once per swipe.
