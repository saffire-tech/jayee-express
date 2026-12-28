import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import {
  isUuid,
  ProductCard,
  ShopCard,
  toProductCard,
  toShopCard,
  type ProductCardRow,
  type ShopCardRow,
} from "@/lib/api-schemas/catalog";
import { onMenuTodayFilter } from "@/lib/menuDays";

export const Route = createFileRoute("/api/public/shops/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getShop",
        public: true,
        input: z.object({ id: z.string() }),
        output: z.object({ shop: ShopCard, products: z.array(ProductCard) }),
        handler: async ({ input, supabase }) => {
          if (!isUuid(input.id)) throw apiError(404, "Shop not found");
          const { data: shop, error } = await supabase
            .from("stores")
            .select("id, name, description, logo_url, cover_url, campus, location")
            .eq("id", input.id)
            .eq("is_active", true)
            .eq("is_verified", true)
            .eq("is_suspended", false)
            .eq("is_scs_corner", false)
            .maybeSingle();
          if (error) throw error;
          if (!shop) throw apiError(404, "Shop not found");
          const { data: products, error: productsError } = await supabase
            .from("products")
            .select("id, name, price, image_url, category, store:stores!inner(name, campus)")
            .eq("store_id", input.id)
            .eq("is_active", true)
            .or(onMenuTodayFilter())
            .order("created_at", { ascending: false })
            .limit(120);
          if (productsError) throw productsError;
          return {
            shop: toShopCard(shop as ShopCardRow),
            products: ((products ?? []) as unknown as ProductCardRow[]).map(toProductCard),
          };
        },
      }),
    ),
  },
});
