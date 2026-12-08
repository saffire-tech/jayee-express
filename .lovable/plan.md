# One-tap "Share all to WhatsApp Status"

## How it works without the WhatsApp API
Phones have a built-in share menu that can send several pictures at once. WhatsApp accepts a batch of pictures from it and lets the owner pick "My status", which posts every picture as its own status update in one go. The app prepares the pictures; the owner makes two taps inside WhatsApp (pick WhatsApp, pick My status, send).

```text
My Store → [Share all to WhatsApp Status]
   → app makes one picture per product (photo + name + price + link)
   → phone share menu opens with all pictures
   → WhatsApp → My status → Send  (all posted at once)
```

## What the owner sees
- A "Share to WhatsApp Status" button in My Store, next to the product list.
- A small window to choose: all products, or tick selected ones (in-stock items preselected; restaurants see only today's dishes).
- Each picture is a branded card: product photo, name, price in ₵, shop name and the short link (jayeeexpress.com/products/<slug>), in the orange/white/black look. The price and link are printed on the picture because WhatsApp Status drops captions sent in batches.
- Progress while cards are prepared, then the share menu opens.

## Limits and fallbacks
- Works on Android and iPhone browsers and the installed app. WhatsApp takes up to about 30 pictures per batch, so larger shops are split into batches of 30 ("Share batch 1 of 3").
- On computers (no share menu to WhatsApp Status), the button downloads all cards as a ZIP and explains how to post them from the phone.
- Status posts still need the owner's final "Send" tap in WhatsApp; no app can post silently without the official API.

## Technical details
- New `src/lib/statusCards.ts`: draw each card on a canvas (1080x1920, story size), load product images with CORS, export JPEG `File`s.
- New `src/components/seller/WhatsAppStatusShare.tsx`: product picker dialog, batching by 30, `navigator.canShare({ files })` then `navigator.share({ files })`; fallback zips with JSZip and downloads.
- Mount the button in `src/pages/SellerDashboard.tsx` products area; uses existing product queries, `onMenuTodayFilter()` for restaurants and `PUBLIC_SITE_URL` for links.
- Small test for the batching rule (e.g. 65 products → 30, 30, 5).
- No database changes.
