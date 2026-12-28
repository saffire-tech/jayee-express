import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { isUuid } from "@/lib/api-schemas/catalog";
import { functionRefusal } from "@/lib/edgeFunctions.server";

export const Route = createFileRoute("/api/public/orders/$id/cancel")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "cancelOrder",
        input: z.object({ id: z.string() }),
        output: z.object({ cancelled: z.boolean() }),
        handler: async ({ input, supabase }) => {
          if (!isUuid(input.id)) throw apiError(404, "Order not found");
          // The website's own cancellation: it checks the buyer, the pending state and the 15 minutes, then refunds.
          const done = await supabase.functions.invoke("cancel-order-refund", { body: { order_id: input.id } });
          const said = (done.data as { error?: string } | null)?.error;
          if (done.error || said) {
            throw apiError(400, said ?? (await functionRefusal(done.error, "This order can no longer be cancelled.")));
          }
          return { cancelled: true };
        },
      }),
    ),
  },
});
