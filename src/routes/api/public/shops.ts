import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { callerCountry } from "@/lib/country.server";
import { ShopCard, toShopCard, type ShopCardRow } from "@/lib/api-schemas/catalog";

export const Route = createFileRoute("/api/public/shops")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listShops",
        public: true,
        input: z.object({ country: z.string().optional() }),
        output: z.object({ shops: z.array(ShopCard) }),
        handler: async ({ input, supabase, userId }) => {
          const country = await callerCountry(supabase, userId, input.country);
          const { data, error } = await supabase
            .from("stores")
            .select("id, name, description, logo_url, cover_url, campus, location")
            .eq("is_active", true)
            .eq("is_verified", true)
            .eq("is_suspended", false)
            .eq("is_scs_corner", false)
            .eq("country", country)
            .order("name")
            .limit(200);
          if (error) throw error;
          return { shops: ((data ?? []) as ShopCardRow[]).map(toShopCard) };
        },
      }),
    ),
  },
});
