import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { isUuid } from "@/lib/api-schemas/catalog";
import { UNTRACKED_STOCK } from "@/lib/menuDays";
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
  store: { id: string; name: string; campus: string | null; logo_url: string | null; is_scs_corner: boolean | null } | null;
};

export const Route = createFileRoute("/api/public/products/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getProduct",
        public: true,
        input: z.object({ id: z.string() }),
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
        }),
        handler: async ({ input, supabase }) => {
          if (!isUuid(input.id)) throw apiError(404, "Product not found");
          const { data, error } = await supabase
            .from("products")
            .select(
              "id, slug, name, description, price, image_url, images, category, is_service, stock, store:stores!inner(id, name, campus, logo_url, is_scs_corner)",
            )
            .eq("id", input.id)
            .eq("is_active", true)
            .maybeSingle();
          if (error) throw error;
          const row = data as unknown as Row | null;
          // SCS Corner dishes are only reachable from the corner itself.
          if (!row?.store || row.store.is_scs_corner) throw apiError(404, "Product not found");
          const stock = row.stock ?? 0;
          // Services and restaurant dishes are not counted, so they never show a number.
          const counted = !row.is_service && stock < UNTRACKED_STOCK / 2;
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
          };
        },
      }),
    ),
  },
});
