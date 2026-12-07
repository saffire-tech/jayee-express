# Restaurant dish uploads and day-based visibility

## What changes for restaurant owners (Add / Edit product)
1. **Category is automatic**: for restaurant shops the category picker is hidden and every dish is saved as "Food".
2. **No base stock**: the "Base Stock Quantity" field is hidden for restaurants. Dishes are not stock-tracked (unlimited), so they never show "out of stock".
3. **"Food varieties" replaces "Product specifications and variations"**:
   - Each variety has: **Variety name** (e.g. "Jollof with chicken"), **Size** (Small / Medium / Large dropdown), **Price**, **Picture**.
   - No colour, quantity/stock or material fields.
   - The list shows e.g. "Jollof with chicken · Large · ₵45".
   - Customers choose a variety when ordering; the seller's order details show the variety name and size.
4. Retail and barber/salon shops keep the current form unchanged.

## What changes for customers
- On the **homepage** (suggested / trending, featured, category browsing), the **Products page** and **search**, a menu dish only appears on the weekdays it's on the menu. Rice set for Monday shows only on Mondays (Accra time).
- Dishes with no menu days set stay hidden from these lists (they're not on any menu).
- The restaurant's own shop page keeps its daily menu, so customers can still pre-order a dish for its next menu day within the week, as today.

## Technical details
- `ProductForm.tsx`: when `isRestaurant`, force `category = "food"` (add "food" to the category list if absent), drop the stock input and submit `stock: null`; replace the variant section with a varieties editor writing `{ color: <variety name>, size: 'Small'|'Medium'|'Large', price, imageUrl, stock: 0 }`. The variety name reuses the existing variant name column (no schema change); labels in order details/cart show "Variety" for restaurant items.
- Stock checks: migration updating `reserve_online_inventory`, `create_direct_orders` and the cart/variant checks so variant stock is skipped when the parent product's `stock IS NULL` (untracked food). `restore_cancelled_inventory` likewise skips untracked variants. Retail behaviour unchanged.
- Day filter: shared helper in `src/lib/menuDays.ts` (`isOnMenuToday`, Africa/Accra), with a query filter `menu_days IS NULL OR menu_days @> {todayIso}` for non-food rows and food rows required to include today; applied in Index, Products, FeaturedProducts, RecommendedProducts/SimilarProducts, GlobalSearch, and the recommendation edge function's results. Unit tests for the helper (Monday dish visible Monday, hidden Tuesday).
- SQL regression extended in `tests/bookings-menus.sql`: ordering a food variety with stock 0 on an untracked dish succeeds; retail variant with stock 0 still rejected.
- Existing restaurant dishes: backfill category to "food" for products in restaurant shops (data update, listed in migration).
