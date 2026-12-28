import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Social media crawler user agents
const crawlerPatterns = [
  'facebookexternalhit',
  'Facebot',
  'Twitterbot',
  'WhatsApp',
  'TelegramBot',
  'LinkedInBot',
  'Slackbot',
  'Discordbot',
  'Pinterest',
  'Googlebot',
];

function isCrawler(userAgent: string): boolean {
  if (!userAgent) return false;
  return crawlerPatterns.some(pattern => 
    userAgent.toLowerCase().includes(pattern.toLowerCase())
  );
}

function generateOGHtml(
  title: string,
  description: string,
  imageUrl: string,
  url: string,
  type: 'product' | 'store' | 'service'
): string {
  const siteName = 'Jayee Express';
  const esc = (s: string) => String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
  const safeTitle = esc(title);
  const safeDescription = esc(description);
  const safeImageUrl = esc(imageUrl);
  const safeUrl = esc(url);
  
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeTitle} | ${siteName}</title>
  
  <!-- Open Graph / Facebook -->
  <meta property="og:type" content="${type === 'product' ? 'product' : 'website'}">
  <meta property="og:url" content="${safeUrl}">
  <meta property="og:title" content="${safeTitle}">
  <meta property="og:description" content="${safeDescription}">
  <meta property="og:image" content="${safeImageUrl}">
  <meta property="og:site_name" content="${siteName}">
  
  <!-- Twitter -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:url" content="${safeUrl}">
  <meta name="twitter:title" content="${safeTitle}">
  <meta name="twitter:description" content="${safeDescription}">
  <meta name="twitter:image" content="${safeImageUrl}">
  
  <!-- WhatsApp -->
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  
  <!-- Redirect for regular users -->
  <script>window.location.href = ${JSON.stringify(url)};</script>
  <noscript>
    <meta http-equiv="refresh" content="0; url=${safeUrl}">
  </noscript>
</head>
<body>
  <p>Redirecting to <a href="${safeUrl}">${safeTitle}</a>...</p>
</body>
</html>`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const pathParts = url.pathname.split('/').filter(Boolean);
    
    // Expected path: /og-redirect?type=product&id=xxx or /og-redirect?type=store&id=xxx or /og-redirect?type=service&id=xxx
    const type = url.searchParams.get('type') as 'product' | 'store' | 'service' | null;
    const id = url.searchParams.get('id');
    // Allow-list of valid origins (prevents open-redirect abuse)
    const ALLOWED_ORIGINS = [
      'https://jayeeexpress.com',
      'https://www.jayeeexpress.com',
      'https://jayee-express.lovable.app',
      'https://uniplug.lovable.app',
    ];
    const requestedOrigin = url.searchParams.get('origin');
    const origin = requestedOrigin && ALLOWED_ORIGINS.includes(requestedOrigin)
      ? requestedOrigin
      : ALLOWED_ORIGINS[0];

    
    if (!type || !id) {
      return new Response('Missing type or id parameter', { 
        status: 400, 
        headers: corsHeaders 
      });
    }

    const userAgent = req.headers.get('user-agent') || '';
    // For services, redirect to the store page since services don't have their own page
    let targetUrl: string;
    if (type === 'service') {
      targetUrl = origin; // Will be updated with store URL after fetching data
    } else {
      targetUrl = `${origin}/${type === 'product' ? 'products' : 'store'}/${id}`;
    }
    
    // For non-crawlers, just redirect immediately
    if (!isCrawler(userAgent)) {
      return new Response(null, {
        status: 302,
        headers: {
          ...corsHeaders,
          'Location': targetUrl,
        },
      });
    }

    // For crawlers, fetch data and return OG meta tags
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    let title = 'Jayee Express';
    let description = "Buy and sell locally in Ghana";
    let imageUrl = 'https://storage.googleapis.com/gpt-engineer-file-uploads/pUKptGpdl1OV5MDWb5P8hRjCVWI2/social-images/social-1781157791512-ChatGPT_Image_May_6,_2026,_03_29_35_PM.webp';

    if (type === 'product') {
      const { data: product, error } = await supabase
        .from('products')
        .select('name, slug, description, image_url, price, store_id, stores!inner(is_scs_corner, is_verified, is_suspended, subscription_expires_at)')
        .eq(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? 'id' : 'slug', id)
        .eq('is_active', true)
        .eq('stores.is_verified', true).eq('stores.is_scs_corner', false)
        .not('stores.is_suspended', 'is', true)
        .gt('stores.subscription_expires_at', new Date().toISOString())
        .single();

      if (error || !product) {
        console.error('Product not found:', error);
        return new Response(null, {
          status: 302,
          headers: { ...corsHeaders, 'Location': targetUrl },
        });
      }

      // Fetch store name separately
      let storeName = 'Jayee Express';
      let storeCountry: string | null = null;
      if (product.store_id) {
        const { data: store } = await supabase
          .from('stores')
          .select('name, country')
          .eq('id', product.store_id)
          .single();
        if (store) { storeName = store.name; storeCountry = store.country; }
      }

      targetUrl = `${origin}/products/${(product as any).slug || id}`;
      title = product.name;
      description = product.description 
        ? `${product.description.substring(0, 150)}${product.description.length > 150 ? '...' : ''}`
        : `${storeCountry === 'KE' ? 'KSh ' : 'GH₵'}${product.price} - Available at ${storeName}`;
      imageUrl = product.image_url || imageUrl;

    } else if (type === 'store') {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const isUuid = uuidRegex.test(id);
      const lookup = supabase
        .from('stores')
        .select('id, slug, name, description, logo_url, cover_url, location, updated_at')
        .eq('is_verified', true).eq('is_scs_corner', false)
        .not('is_suspended', 'is', true)
        .gt('subscription_expires_at', new Date().toISOString());
      const { data: store, error } = isUuid
        ? await lookup.eq('id', id).single()
        : await lookup.eq('slug', id).single();

      if (error || !store) {
        console.error('Store not found:', error);
        return new Response(null, {
          status: 302,
          headers: { ...corsHeaders, 'Location': targetUrl },
        });
      }

      // Redirect users to the pretty slug URL when available
      targetUrl = `${origin}/store/${(store as any).slug || store.id}`;

      title = store.name;
      description = store.description 
        ? `${store.description.substring(0, 150)}${store.description.length > 150 ? '...' : ''}`
        : `Shop at ${store.name}${store.location ? ` - ${store.location}` : ''} on Jayee Express`;
      // Always prefer the store's own logo for social previews; fall back to cover, then default
      const rawImg = store.logo_url || store.cover_url || imageUrl;
      // Append updated_at as a cache-buster so social platforms refresh when the store updates its logo
      const v = (store as any).updated_at ? `v=${encodeURIComponent(new Date((store as any).updated_at).getTime())}` : '';
      imageUrl = v ? `${rawImg}${rawImg.includes('?') ? '&' : '?'}${v}` : rawImg;
    } else if (type === 'service') {
      const { data: service, error } = await supabase
        .from('store_web_services')
        .select('name, description, image_url, url, store_id, stores!inner(is_scs_corner, is_verified, is_suspended, subscription_expires_at)')
        .eq('id', id)
        .eq('is_active', true)
        .eq('stores.is_verified', true).eq('stores.is_scs_corner', false)
        .not('stores.is_suspended', 'is', true)
        .gt('stores.subscription_expires_at', new Date().toISOString())
        .single();

      if (error || !service) {
        console.error('Service not found:', error);
        return new Response(null, {
          status: 302,
          headers: { ...corsHeaders, 'Location': origin },
        });
      }

      // Fetch store info for the redirect URL and fallback image
      let storeName = 'Jayee Express';
      let storeImageUrl = '';
      if (service.store_id) {
        const { data: store } = await supabase
          .from('stores')
          .select('name, logo_url, cover_url')
          .eq('id', service.store_id)
          .single();
        if (store) {
          storeName = store.name;
          storeImageUrl = store.cover_url || store.logo_url || '';
          targetUrl = `${origin}/store/${service.store_id}`;
        }
      }

      title = service.name;
      description = service.description 
        ? `${service.description.substring(0, 150)}${service.description.length > 150 ? '...' : ''}`
        : `${service.name} - Available at ${storeName} on Jayee Express`;
      // Use service image, fall back to store image, then default
      imageUrl = service.image_url || storeImageUrl || imageUrl;
    }

    const html = generateOGHtml(title, description, imageUrl, targetUrl, type);
    
    return new Response(html, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=300', // Cache for 5 minutes
      },
    });

  } catch (error) {
    console.error('Error in og-redirect:', error);
    return new Response('Internal Server Error', { 
      status: 500, 
      headers: corsHeaders 
    });
  }
});
