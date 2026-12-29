import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { ProductCard, searchPattern, toProductCard, type ProductCardRow } from "@/lib/api-schemas/catalog";
import { callerCountry } from "@/lib/country.server";
import { onMenuTodayFilter } from "@/lib/menuDays";

export const Route = createFileRoute("/api/public/products")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listProducts",
        public: true,
        input: z.object({
          search: z.string().trim().max(80).optional(),
          category: z.string().trim().max(60).optional(),
          /** The country a signed-out visitor picked on their device. */
          country: z.string().optional(),
        }),
        output: z.object({ products: z.array(ProductCard), categories: z.array(z.string()) }),
        handler: async ({ input, supabase, userId }) => {
          const country = await callerCountry(supabase, userId, input.country);
          // SCS Corner dishes stay out of every public list.
          let query = supabase
            .from("products")
            .select("id, name, price, image_url, category, store:stores!inner(name, campus, is_scs_corner, country)")
            .eq("is_active", true)
            .or(onMenuTodayFilter(new Date(), country))
            .eq("store.is_scs_corner", false)
            .eq("store.country", country)
            .order("created_at", { ascending: false })
            .limit(120);
          if (input.search) query = query.ilike("name", searchPattern(input.search));
          const { data, error } = await query;
          if (error) throw error;
          const rows = (data ?? []) as unknown as ProductCardRow[];
          const categories = [...new Set(rows.map((row) => row.category).filter((c): c is string => !!c))].sort();
          const shown = input.category ? rows.filter((row) => row.category === input.category) : rows;
          return { products: shown.map(toProductCard), categories };
        },
      }),
    ),
  },
});
