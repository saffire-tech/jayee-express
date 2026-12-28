import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { isUuid } from "@/lib/api-schemas/catalog";

export const Route = createFileRoute("/api/public/orders/$id/received")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "confirmOrderReceived",
        input: z.object({ id: z.string() }),
        output: z.object({ received: z.boolean() }),
        handler: async ({ input, supabase, userId }) => {
          if (!isUuid(input.id)) throw apiError(404, "Order not found");
          const saved = await supabase
            .from("orders")
            .update({ delivery_status: "confirmed", status: "completed" })
            .eq("id", input.id)
            .eq("buyer_id", userId)
            .eq("delivery_status", "delivered")
            .select("id");
          if (saved.error) throw saved.error;
          if (!saved.data?.length) throw apiError(409, "This order can't be confirmed yet: the rider has not marked it delivered.");
          // Older orders paid the rider through the app; newer ones pay in cash and this does nothing for them.
          try {
            await supabase.functions.invoke("payout-delivery", { body: { order_id: input.id } });
          } catch (error) {
            console.error("Rider payout after confirmation failed", error);
          }
          return { received: true };
        },
      }),
    ),
  },
});
