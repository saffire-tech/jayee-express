# Clean share links on jayeeexpress.com

## What you'll get
- Sharing a product gives: `https://jayeeexpress.com/products/derby-shoe`
- Sharing a shop gives: `https://jayeeexpress.com/store/<shop-name>` (shops already have names in their address)
- Sharing a service gives: `https://jayeeexpress.com/services/<service-name>`
- No more long backend links or jayee-express.lovable.app in anything people copy or send on WhatsApp, X or Facebook.
- Old links people already shared keep working and land on the right page.
- WhatsApp/Facebook still show the product picture, name and price in the preview.

## Finding
- The share button currently wraps every product, shop and service link in a backend preview link, which is why the long backend address shows.
- Products have no readable name in their address today, only a long code.
- jayeeexpress.com is not connected to this project's Lovable hosting; it is served by Vercel from your GitHub code. The plan works with that setup.

## Steps
1. Give every product a readable address name (e.g. `derby-shoe`), created automatically from the product name; duplicates get a short ending (`derby-shoe-2`). Existing products are filled in once.
2. Add pages `/products/:name` and `/services/:name`; keep `/product/<code>` working by redirecting to the new address.
3. Share button, "copy link" and all share menus always use `https://jayeeexpress.com` plus the clean path, wherever the app is opened from.
4. Link previews: add a Vercel rule so only link-preview bots (WhatsApp, Facebook, X, Telegram, LinkedIn) are quietly served the picture-and-price preview from the backend; real visitors get the normal app. The visible link never changes.
5. The preview page's "open" redirect and canonical tags point to jayeeexpress.com instead of lovable.app.

## Technical details
- Migration: `products.slug text unique`, backfill via existing `public.slugify` with numeric suffix on conflict; BEFORE INSERT/UPDATE trigger sets slug when null (not overwritten on rename, so links stay stable). Same for services if they lack a slug.
- `ProductDetail` loads by slug, falls back to id (UUID regex) and `navigate(replace)` to slug path.
- `ShareButton.getShareableUrl` returns `${PUBLIC_SITE_URL}${path}`; `PUBLIC_SITE_URL = "https://jayeeexpress.com"` shared with `SEO.tsx`.
- `vercel.json`: rewrites with `has: [{type:"header", key:"user-agent", value:"(?i).*(facebookexternalhit|WhatsApp|Twitterbot|TelegramBot|LinkedInBot|Slackbot|Discordbot).*"}]` for `/products/:slug`, `/store/:slug`, `/services/:slug` to the og-redirect function, then SPA fallback rewrite.
- `og-redirect`: accept `slug` lookups, default origin `https://jayeeexpress.com`, add it to the allowed origins list.
- Internal links (`/product/${id}`) across the app switched to `/products/${slug}`.

## Note
If you'd rather have Lovable host jayeeexpress.com instead of Vercel, connect it in Project Settings → Domains; step 4 would then not be needed for the link, but previews would show the general site picture rather than each product.
