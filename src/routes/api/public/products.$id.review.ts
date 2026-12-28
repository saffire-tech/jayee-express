import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { isUuid } from "@/lib/api-schemas/catalog";

export const Route = createFileRoute("/api/public/products/$id/review")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "reviewProduct",
        input: z.object({
          id: z.string(),
          rating: z.number().int().min(1).max(5),
          comment: z.string().trim().max(1000).optional(),
        }),
        output: z.object({ rating: z.number() }),
        handler: async ({ input, supabase, userId }) => {
          if (!isUuid(input.id)) throw apiError(404, "Product not found");
          // One review per buyer per product; the database only accepts it after a purchase.
          const saved = await supabase
            .from("reviews")
            .upsert(
              { product_id: input.id, user_id: userId, rating: input.rating, comment: input.comment || null },
              { onConflict: "user_id,product_id" },
            )
            .select("rating")
            .single();
          if (saved.error) {
            if (saved.error.code === "42501") throw apiError(400, "You can review a product once you have bought it.");
            throw saved.error;
          }
          return { rating: saved.data.rating };
        },
      }),
    ),
  },
});
