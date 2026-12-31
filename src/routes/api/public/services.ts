import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { SERVICE_COLUMNS, ServiceCard, toServiceCard, type ServiceCardRow } from "@/lib/api-schemas/catalog";
import { callerCountry } from "@/lib/country.server";

export const Route = createFileRoute("/api/public/services")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listServices",
        public: true,
        input: z.object({ country: z.string().optional() }),
        output: z.object({ services: z.array(ServiceCard) }),
        handler: async ({ input, supabase, userId }) => {
          const country = await callerCountry(supabase, userId, input.country);
          // Row-level security already hides services of shops the caller cannot see; the filters keep the list to open shops.
          const { data, error } = await supabase
            .from("services")
            .select(SERVICE_COLUMNS)
            .eq("is_active", true)
            .eq("store.is_active", true)
            .eq("store.is_verified", true)
            .eq("store.is_suspended", false)
            .eq("store.is_scs_corner", false)
            .eq("store.country", country)
            .order("sort_order")
            .limit(200);
          if (error) throw error;
          return { services: ((data ?? []) as unknown as ServiceCardRow[]).map(toServiceCard) };
        },
      }),
    ),
  },
});
