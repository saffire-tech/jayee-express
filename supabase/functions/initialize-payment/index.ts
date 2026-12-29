import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { paystackInitialize, newReference } from '../_shared/paystack.ts';
import { assertRequestedStock } from '../_shared/inventory.ts';
import { z } from 'npm:zod@3';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

const requestSchema = z.object({
  items: z.array(z.object({ product_id: z.string().uuid(), variant_id: z.string().uuid().nullable().optional(), quantity: z.coerce.number().int().min(1).max(100000), menu_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional() })).min(1).max(200),
  deliveryData: z.object({
    deliveryType: z.enum(['pickup','delivery']).optional(),
    deliveryLatitude: z.number().min(-90).max(90).nullable().optional(),
    deliveryLongitude: z.number().min(-180).max(180).nullable().optional(),
    deliveryAddress: z.string().max(1000).nullable().optional(),
    deliveryLandmark: z.string().max(1000).nullable().optional(),
  }).optional(),
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    const url = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !anonKey || !serviceKey) throw new Error('Payment configuration is unavailable');
    const supabaseAuth = createClient(
      url,
      anonKey,
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    );

    const { data: { user }, error: authError } = await supabaseAuth.auth.getUser();
    if (authError || !user) {
      throw new Error('Unauthorized');
    }

    const admin = createClient(url, serviceKey);

    const parsed = requestSchema.safeParse(await req.json());
    if (!parsed.success) return new Response(JSON.stringify({ error: 'Invalid checkout details', fields: parsed.error.flatten() }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    const { items, deliveryData } = parsed.data;

    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('No items provided');
    }

    const productIds = items.map((i: any) => i.product_id).filter(Boolean);

    const { data: products, error: prodErr } = await admin
      .from('products')
      .select('id, price, name, store_id, is_active, stock')
      .in('id', productIds);

    if (prodErr) throw prodErr;

    const priceMap: Record<string, { price: number; name: string; store_id: string; is_active: boolean; stock: number | null }> = {};
    for (const p of products || []) {
      priceMap[p.id] = p as any;
    }

    for (const item of items) {
      const p = priceMap[item.product_id];
      if (!p || !p.is_active) {
        throw new Error(`Invalid product: ${item.product_id}`);
      }
    }

    const uniqueStoreIds = Array.from(new Set((products || []).map((p: any) => p.store_id)));

    const { data: storeRows, error: storeErr } = await admin
      .from('stores')
      .select('id, name, delivery_enabled, latitude, longitude, online_payment_enabled, is_scs_corner, user_id, is_verified, is_suspended, subscription_expires_at, city, country')
      .in('id', uniqueStoreIds);

    if (storeErr) throw storeErr;

    // Only shops the buyer can actually see may be bought from
    const { data: buyerProfile } = await admin.from('profiles').select('city, country').eq('user_id', user.id).maybeSingle();
    const buyerCity = (buyerProfile as { city?: string | null } | null)?.city ?? null;
    if (!buyerProfile?.country) throw new Error("Choose your country before checking out.");
    for (const s of storeRows || []) {
      const st = s as any;
      if (st.country !== buyerProfile.country) throw new Error("This shop is not available in your country.");
      if (st.country === "KE") throw new Error("Kenyan shops take payment directly by mobile money.");
      const visible = st.user_id === user.id || (st.is_verified === true && !st.is_suspended
        && st.subscription_expires_at && new Date(st.subscription_expires_at) > new Date()
        && (!buyerCity || st.city === buyerCity));
      if (!visible) throw new Error(`${st.name} is not available right now`);
    }
    if ((storeRows || []).length !== uniqueStoreIds.length) throw new Error('Some products are not available');

    if ((storeRows || []).some((s: any) => s.is_scs_corner)) throw new Error("Order SCS meals from the SCS corner.");

    const storeMap = new Map((storeRows || []).map((store: any) => [store.id, store]));

    const directStore = (storeRows || []).find((s: any) => s.online_payment_enabled === false);
    if (directStore) {
      throw new Error(`${directStore.name} takes payment directly by MoMo, not in the app.`);
    }

    const { data: allVariants, error: varErr } = await admin
      .from('product_variants')
      .select('id, product_id, color, size, material, stock')
      .in('product_id', productIds);

    if (varErr) throw varErr;

    const variantsByProduct: Record<string, any[]> = {};
    for (const v of allVariants || []) {
      (variantsByProduct[v.product_id] ||= []).push(v);
    }

    const resolvedVariant: Record<number, any | null> = {};
    items.forEach((item: any, idx: number) => {
      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty < 1) {
        throw new Error('Invalid quantity');
      }

      const options = variantsByProduct[item.product_id] || [];
      if (options.length === 0) {
        resolvedVariant[idx] = null;
        return;
      }

      const productName = priceMap[item.product_id].name;
      if (!item.variant_id) {
        throw new Error(`Please choose a variant for "${productName}" before checkout.`);
      }

      const chosen = options.find((v) => v.id === item.variant_id);
      if (!chosen) {
        throw new Error(`The selected variant for "${productName}" is no longer available. Please choose again.`);
      }

      if ((chosen.stock ?? 0) < qty) {
        throw new Error(`The selected variant for "${productName}" doesn't have enough stock.`);
      }

      resolvedVariant[idx] = chosen;
    });

    assertRequestedStock(items, products || [], allVariants || []);

    const subtotal = items.reduce(
      (sum: number, item: any) =>
        sum + priceMap[item.product_id].price * (parseInt(item.quantity) || 1),
      0
    );

    const deliveryType = deliveryData?.deliveryType === 'delivery' ? 'delivery' : 'pickup';
    const destLat = deliveryData?.deliveryLatitude ?? null;
    const destLng = deliveryData?.deliveryLongitude ?? null;

    let deliveryFee = 0;

    if (deliveryType === 'delivery') {
      const blockedStore = uniqueStoreIds.find(
        (storeId) => storeMap.get(storeId)?.delivery_enabled === false
      );

      if (blockedStore) {
        throw new Error('One or more stores in your cart does not allow delivery.');
      }

      const missingLocation = uniqueStoreIds.some(
        (storeId) => {
          const store = storeMap.get(storeId);
          return !store || store.latitude == null || store.longitude == null;
        }
      );

      if (missingLocation) {
        throw new Error('One or more stores in your cart is missing a delivery location.');
      }

      if (destLat == null || destLng == null) {
        throw new Error('Please set your delivery location on the map.');
      }
      // Delivery is billed by the shop's rider and paid in cash on delivery,
      // so only the goods are charged online.
    }

    const totalGhs = Number((subtotal + deliveryFee).toFixed(2));
    if (totalGhs <= 0.01) {
      throw new Error('Order total is too small to charge');
    }

    const storeGroups: Record<string, any[]> = {};
    items.forEach((item: any, idx: number) => {
      const p = priceMap[item.product_id];
      const v = resolvedVariant[idx];

      if (!storeGroups[p.store_id]) {
        storeGroups[p.store_id] = [];
      }

      storeGroups[p.store_id].push({
        product_id: item.product_id,
        quantity: parseInt(item.quantity) || 1,
        price: p.price,
        name: p.name,
        variant_id: v?.id ?? null,
        color: v?.color ?? null,
        size: v?.size ?? null,
        material: v?.material ?? null,
        menu_date: item.menu_date ?? null,
      });
    });

    const metadata = {
      buyer_id: user.id,
      user_id: user.id,
      delivery_type: deliveryType,
      delivery_fee: deliveryFee,
      delivery_latitude: destLat,
      delivery_longitude: destLng,
      delivery_address: deliveryData?.deliveryAddress || null,
      delivery_landmark: deliveryData?.deliveryLandmark || null,
      store_groups: Object.entries(storeGroups).map(([storeId, storeItems]) => ({
        store_id: storeId,
        items: storeItems,
      })),
    };

    const reference = newReference();

    const { error: attemptErr } = await admin.from('payment_attempts').insert({
      reference,
      buyer_id: user.id,
      amount: totalGhs,
      currency: 'GHS',
      kind: 'order',
      status: 'initialized',
      provider: 'paystack',
      payload: metadata,
    });

    if (attemptErr) {
      console.error('Failed to record payment_attempt:', attemptErr);
      throw new Error('Could not record payment attempt. Please try again.');
    }

    const init = await paystackInitialize({
      email: user.email || `${user.id}@users.jayeeexpress.com`,
      amountGhs: totalGhs,
      reference,
      metadata: { user_id: user.id },
    });

    if (!init.ok) {
      await admin
        .from('payment_attempts')
        .update({
          status: 'failed',
          provider_status: 'init_failed',
          last_error: init.message,
          verified_at: new Date().toISOString(),
        })
        .eq('reference', reference);

      throw new Error(init.message);
    }

    return new Response(
      JSON.stringify({
        reference,
        access_code: init.accessCode,
        authorization_url: init.authorizationUrl,
        amount: totalGhs,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error: unknown) {
    console.error('Payment init error:', error);

    return new Response(
      JSON.stringify({
        error: (error as Error).message,
      }),
      {
        status: 400,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});
