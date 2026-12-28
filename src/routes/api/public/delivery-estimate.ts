import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { loadCart } from "@/lib/cart.server";
import { deliveryRatesFor } from "@/lib/country.server";
import { deliveryEstimate } from "@/lib/shopping";

export const Route = createFileRoute("/api/public/delivery-estimate")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "estimateDelivery",
        input: z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) }),
        output: z.object({
          /** One rider per shop, so one estimate per shop. */
          shops: z.array(z.object({ name: z.string(), km: z.number(), fee: z.number() })),
          total: z.number(),
          /** How far the rider may move the suggested fee, in the shop's currency. */
          adjust: z.number(),
        }),
        handler: async ({ input, supabase, userId }) => {
          const { cart, shops } = await loadCart(supabase, userId);
          if (!cart.deliveryAvailable) throw apiError(400, cart.deliveryNote ?? "Delivery is not available for this cart.");
          return deliveryEstimate(
            shops.map((s) => ({ name: s.name, latitude: s.latitude ?? 0, longitude: s.longitude ?? 0 })),
            input.latitude,
            input.longitude,
            await deliveryRatesFor(supabase, shops[0]?.country),
          );
        },
      }),
    ),
  },
});
