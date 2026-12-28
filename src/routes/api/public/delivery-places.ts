import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { searchPattern } from "@/lib/api-schemas/catalog";

export const Route = createFileRoute("/api/public/delivery-places")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listDeliveryPlaces",
        input: z.object({ search: z.string().max(80).optional() }),
        output: z.object({
          places: z.array(z.object({ id: z.string(), name: z.string(), latitude: z.number(), longitude: z.number() })),
        }),
        handler: async ({ input, supabase }) => {
          // Places customers pinned on the website's map, most used first.
          let query = supabase.from("community_locations").select("id, name, latitude, longitude").eq("is_flagged", false);
          const search = input.search?.trim();
          if (search) query = query.ilike("name", searchPattern(search));
          const { data, error } = await query.order("usage_count", { ascending: false }).limit(40);
          if (error) throw error;
          return { places: (data ?? []).map((p) => ({ id: p.id, name: p.name, latitude: p.latitude, longitude: p.longitude })) };
        },
      }),
    ),
  },
});
