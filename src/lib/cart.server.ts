import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod/v4";

import type { Database } from "@/integrations/supabase/types";
import type { Cart } from "@/lib/api-schemas/shopping";
import { foodOrderDates } from "@/lib/menuDays";
import { choiceLabel, deliveryBlock, orderDateLabel } from "@/lib/shopping";

type Db = SupabaseClient<Database>;

type StoreRow = {
  id: string;
  name: string;
  delivery_enabled: boolean | null;
  online_payment_enabled: boolean | null;
  latitude: number | null;
  longitude: number | null;
  is_scs_corner: boolean | null;
  country?: string | null;
};
type LineRow = {
  id: string;
  product_id: string;
  quantity: number;
  variant_id: string | null;
  color: string | null;
  size: string | null;
  material: string | null;
  menu_date: string | null;
  product: {
    id: string;
    name: string;
    price: number | string;
    image_url: string | null;
    is_active: boolean | null;
    menu_days: number[] | null;
    store: StoreRow | null;
  } | null;
};

export interface LoadedCart {
  cart: z.infer<typeof Cart>;
  /** What checkout sends on: only lines that can be bought. */
  lines: { productId: string; variantId: string | null; quantity: number; menuDate: string | null; shop: StoreRow; direct: boolean }[];
  shops: StoreRow[];
}

const PENDING_WINDOW_MS = 5 * 60 * 1000;

/** The signed-in buyer's cart, with everything checkout needs to decide what happens next. */
export async function loadCart(supabase: Db, userId: string): Promise<LoadedCart> {
  const { data, error } = await supabase
    .from("cart_items")
    .select(
      "id, product_id, quantity, variant_id, color, size, material, menu_date, product:products(id, name, price, image_url, is_active, menu_days, store:stores(id, name, delivery_enabled, online_payment_enabled, latitude, longitude, is_scs_corner, country))",
    )
    .eq("user_id", userId)
    .order("created_at");
  if (error) throw error;
  const rows = (data ?? []) as unknown as LineRow[];

  const productIds = [...new Set(rows.map((r) => r.product_id))];
  const withVarieties = new Set<string>();
  if (productIds.length) {
    const varieties = await supabase.from("product_variants").select("product_id").in("product_id", productIds);
    if (varieties.error) throw varieties.error;
    for (const v of varieties.data ?? []) withVarieties.add(v.product_id);
  }

  const since = new Date(Date.now() - PENDING_WINDOW_MS).toISOString();
  const attempt = await supabase
    .from("payment_attempts")
    .select("reference")
    .eq("buyer_id", userId)
    .eq("status", "initialized")
    .eq("kind", "order")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const pendingPaymentReference = attempt.error ? null : (attempt.data?.reference ?? null);

  const shops = new Map<string, StoreRow>();
  const buyable: LoadedCart["lines"] = [];
  let subtotal = 0;
  let payInApp = 0;
  let payToShops = 0;
  let itemCount = 0;
  let blocker: string | null = null;

  const lines = rows.map((row) => {
    const product = row.product;
    const shop = product?.store ?? null;
    // SCS Corner dishes are ordered only from the corner on the website.
    const available = !!product && product.is_active === true && !!shop && !shop.is_scs_corner;
    const price = Number(product?.price ?? 0);
    const needsChoice = available && !row.variant_id && withVarieties.has(row.product_id);
    const name = product?.name ?? "Unavailable product";
    if (available && shop) {
      shops.set(shop.id, shop);
      const direct = shop.online_payment_enabled === false;
      subtotal += price * row.quantity;
      if (direct) payToShops += price * row.quantity;
      else payInApp += price * row.quantity;
      itemCount += row.quantity;
      buyable.push({ productId: row.product_id, variantId: row.variant_id, quantity: row.quantity, menuDate: row.menu_date, shop, direct });
      if (needsChoice) blocker ??= `Choose an option for "${name}" first.`;
      // Re-check at checkout: a saved day may have expired or the shop's menu may have changed.
      if (product.menu_days?.length && !foodOrderDates(product.menu_days, new Date(), shop.country ?? "GH").some((day) => day.date === row.menu_date)) {
        blocker ??= `Choose a new day for "${name}".`;
      }
    } else {
      blocker ??= `Remove "${name}" to continue: it is no longer available.`;
    }
    return {
      id: row.id,
      productId: row.product_id,
      name,
      price,
      lineTotal: price * row.quantity,
      imageUrl: product?.image_url ?? null,
      quantity: row.quantity,
      shopName: shop?.name ?? "",
      variantId: row.variant_id,
      menuDate: row.menu_date,
      choice: choiceLabel(row),
      needsChoice,
      menuDay: row.menu_date ? orderDateLabel(row.menu_date) : null,
      available,
    };
  });

  const shopList = [...shops.values()];
  const deliveryNote = shopList.length
    ? deliveryBlock(shopList.map((s) => ({ name: s.name, delivers: s.delivery_enabled !== false, hasPin: s.latitude != null && s.longitude != null })))
    : null;
  if (!blocker && pendingPaymentReference && payInApp > 0) {
    blocker = "A recent payment is still being confirmed. Give it a minute: you will not be charged twice.";
  }

  return {
    cart: {
      lines,
      itemCount,
      subtotal,
      payInApp,
      payToShops,
      directShopNames: shopList.filter((s) => s.online_payment_enabled === false).map((s) => s.name),
      deliveryAvailable: shopList.length > 0 && deliveryNote === null,
      deliveryNote,
      pendingPaymentReference,
      blocker,
    },
    lines: buyable,
    shops: shopList,
  };
}
