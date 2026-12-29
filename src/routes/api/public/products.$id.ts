import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { callerCountry } from "@/lib/country.server";
import { isUuid } from "@/lib/api-schemas/catalog";
import { defaultFoodOrderDate, UNTRACKED_STOCK } from "@/lib/menuDays";
import { choiceLabel, orderDateChoices } from "@/lib/shopping";
import { PUBLIC_SITE_URL } from "@/lib/siteUrl";

type Row = {
  id: string;
  slug: string | null;
  name: string;
  description: string | null;
  price: number | string;
  image_url: string | null;
  images: string[] | null;
  category: string | null;
  is_service: boolean | null;
  stock: number | null;
  menu_days: number[] | null;
  store: { id: string; name: string; campus: string | null; logo_url: string | null; is_scs_corner: boolean | null } | null;
};

export const Route = createFileRoute("/api/public/products/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getProduct",
        public: true,
        input: z.object({ id: z.string(), country: z.string().optional() }),
        output: z.object({
          id: z.string(),
          name: z.string(),
          description: z.string().nullable(),
          price: z.number(),
          images: z.array(z.string()),
          category: z.string().nullable(),
          isService: z.boolean(),
          availability: z.enum(["available", "low", "out"]),
          stockLeft: z.number().nullable(),
          shop: z.object({
            id: z.string(),
            name: z.string(),
            area: z.string().nullable(),
            logoUrl: z.string().nullable(),
          }),
          webUrl: z.string(),
          /** The varieties to choose from; empty when the product has none. One must be chosen before it enters the cart. */
          options: z.array(z.object({ id: z.string(), label: z.string(), available: z.boolean() })),
          /** For menu dishes: the days it can be ordered for. Empty for everything else. */
          orderDays: z.array(z.object({ date: z.string(), label: z.string() })),
          /** The day picked for the buyer when the dish is served today. */
          defaultDay: z.string().nullable(),
        }),
        handler: async ({ input, supabase, userId }) => {
          const country = await callerCountry(supabase, userId, input.country);
          if (!isUuid(input.id)) throw apiError(404, "Product not found");
          const { data, error } = await supabase
            .from("products")
            .select(
              "id, slug, name, description, price, image_url, images, category, is_service, stock, menu_days, store:stores!inner(id, name, campus, logo_url, is_scs_corner, country)",
            )
            .eq("id", input.id)
            .eq("store.country", country)
            .eq("is_active", true)
            .maybeSingle();
          if (error) throw error;
          const row = data as unknown as Row | null;
          // SCS Corner dishes are only reachable from the corner itself.
          if (!row?.store || row.store.is_scs_corner) throw apiError(404, "Product not found");
          const stock = row.stock ?? 0;
          // Services and restaurant dishes are not counted, so they never show a number.
          const counted = !row.is_service && stock < UNTRACKED_STOCK / 2;
          const varieties = await supabase.from("product_variants").select("id, color, size, material, stock").eq("product_id", row.id);
          if (varieties.error) throw varieties.error;
          const images = row.images?.length ? row.images : row.image_url ? [row.image_url] : [];
          return {
            id: row.id,
            name: row.name,
            description: row.description,
            price: Number(row.price),
            images,
            category: row.category,
            isService: !!row.is_service,
            availability: !counted ? ("available" as const) : stock <= 0 ? ("out" as const) : stock <= 5 ? ("low" as const) : ("available" as const),
            stockLeft: counted && stock > 0 && stock <= 5 ? stock : null,
            shop: { id: row.store.id, name: row.store.name, area: row.store.campus, logoUrl: row.store.logo_url },
            webUrl: `${PUBLIC_SITE_URL}/products/${row.slug ?? row.id}`,
            options: (varieties.data ?? []).map((v, index) => ({
              id: v.id,
              label: choiceLabel(v) ?? `Option ${index + 1}`,
              available: (v.stock ?? 0) > 0,
            })),
            orderDays: orderDateChoices(row.menu_days, new Date(), country),
            defaultDay: row.menu_days?.length ? defaultFoodOrderDate(row.menu_days, new Date(), country) : null,
          };
        },
      }),
    ),
  },
});
