import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { getGroupsByCity } from "@/config/locations";
import { apiGet, apiHandlers } from "@/lib/api-route";
import { AreaGroup, WEBSITE_ONLY_AREA } from "@/lib/api-schemas/account";

export const Route = createFileRoute("/api/public/areas")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listAreas",
        public: true,
        input: z.object({ city: z.string().optional(), country: z.string().optional() }),
        output: z.object({ groups: z.array(AreaGroup) }),
        handler: async ({ input, supabase }) => {
          const country = input.country === "KE" ? "KE" : "GH";
          let query = supabase.from("locations").select("zone, name").eq("is_active", true).eq("country", country);
          if (input.city && country === "GH") query = query.eq("city", input.city);
          const { data, error } = await query.order("zone").order("display_order");
          const byZone = new Map<string, string[]>();
          for (const row of error ? [] : (data ?? [])) byZone.set(row.zone, [...(byZone.get(row.zone) ?? []), row.name]);
          // The admin-managed list leads; the built-in one answers while it is empty or unreachable.
          const groups = byZone.size
            ? Array.from(byZone, ([name, areas]) => ({ name, areas }))
            : getGroupsByCity(input.city, country).map((group) => ({ name: group.name, areas: group.locations }));
          return {
            groups: groups
              .map((group) => ({ ...group, areas: group.areas.filter((area) => area !== WEBSITE_ONLY_AREA) }))
              .filter((group) => group.areas.length > 0),
          };
        },
      }),
    ),
  },
});
