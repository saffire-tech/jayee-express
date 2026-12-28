import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiHandlers, apiPatch } from "@/lib/api-route";
import { isUuid } from "@/lib/api-schemas/catalog";
import { Cart } from "@/lib/api-schemas/shopping";
import { loadCart } from "@/lib/cart.server";
import { refuseOnRule } from "@/lib/edgeFunctions.server";

export const Route = createFileRoute("/api/public/cart/$id")({
  server: {
    handlers: apiHandlers(
      apiPatch({
        name: "updateCartLine",
        input: z.object({
          id: z.string(),
          quantity: z.number().int().min(1).max(99).optional(),
          /** Sets the variety for a line that has none or changes it. */
          variantId: z.string().optional(),
        }),
        output: Cart,
        handler: async ({ input, supabase, userId }) => {
          if (!isUuid(input.id)) throw apiError(404, "That item is no longer in your cart.");
          const line = await supabase.from("cart_items").select("id, product_id").eq("id", input.id).eq("user_id", userId).maybeSingle();
          if (line.error) throw line.error;
          if (!line.data) throw apiError(404, "That item is no longer in your cart.");
          const changes: { quantity?: number; variant_id?: string; color?: string | null; size?: string | null; material?: string | null } = {};
          if (input.quantity !== undefined) changes.quantity = input.quantity;
          if (input.variantId !== undefined) {
            const variety = isUuid(input.variantId)
              ? await supabase
                  .from("product_variants")
                  .select("id, color, size, material, stock")
                  .eq("id", input.variantId)
                  .eq("product_id", line.data.product_id)
                  .maybeSingle()
              : { data: null, error: null };
            if (variety.error) throw variety.error;
            if (!variety.data) throw apiError(400, "That option is no longer available. Choose again.");
            if ((variety.data.stock ?? 0) <= 0) throw apiError(400, "That option is sold out.");
            changes.variant_id = variety.data.id;
            changes.color = variety.data.color;
            changes.size = variety.data.size;
            changes.material = variety.data.material;
          }
          if (Object.keys(changes).length) {
            const saved = await supabase.from("cart_items").update(changes).eq("id", line.data.id).eq("user_id", userId);
            refuseOnRule(saved.error);
          }
          return (await loadCart(supabase, userId)).cart;
        },
      }),
      apiDelete({
        name: "removeCartLine",
        input: z.object({ id: z.string() }),
        output: Cart,
        handler: async ({ input, supabase, userId }) => {
          if (isUuid(input.id)) {
            const { error } = await supabase.from("cart_items").delete().eq("id", input.id).eq("user_id", userId);
            if (error) throw error;
          }
          return (await loadCart(supabase, userId)).cart;
        },
      }),
    ),
  },
});
