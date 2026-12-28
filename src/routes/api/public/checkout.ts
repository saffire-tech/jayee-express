import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { loadCart } from "@/lib/cart.server";
import { functionRefusal, refuseOnRule } from "@/lib/edgeFunctions.server";

export const Route = createFileRoute("/api/public/checkout")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "checkout",
        input: z.object({
          delivery: z.object({
            type: z.enum(["pickup", "delivery"]),
            latitude: z.number().min(-90).max(90).optional(),
            longitude: z.number().min(-180).max(180).optional(),
            landmark: z.string().trim().max(200).optional(),
          }),
        }),
        output: z.object({
          /** Orders placed with shops that are paid directly by MoMo. */
          directOrders: z.number(),
          /** The in-app payment to complete, when part of the cart is paid in the app. */
          payment: z.object({ reference: z.string(), url: z.string(), amount: z.number() }).nullable(),
          /** Set when direct orders went through but the in-app payment could not be started. */
          problem: z.string().nullable(),
        }),
        handler: async ({ input, supabase, userId }) => {
          const { cart, lines } = await loadCart(supabase, userId);
          if (!lines.length) throw apiError(400, "Your cart is empty.");
          if (cart.blocker) throw apiError(400, cart.blocker);

          const toBuyer = input.delivery.type === "delivery";
          if (toBuyer) {
            if (!cart.deliveryAvailable) throw apiError(400, cart.deliveryNote ?? "Delivery is not available for this cart.");
            if (input.delivery.latitude === undefined || input.delivery.longitude === undefined) {
              throw apiError(400, "Choose where your order should be delivered.");
            }
          }
          // Delivery is paid to the shop's rider in cash, so nothing is added to what is charged here.
          const deliveryData = {
            deliveryType: input.delivery.type,
            deliveryFee: 0,
            deliveryLatitude: toBuyer ? (input.delivery.latitude ?? null) : null,
            deliveryLongitude: toBuyer ? (input.delivery.longitude ?? null) : null,
            deliveryLandmark: toBuyer ? input.delivery.landmark || null : null,
          };
          const item = (l: (typeof lines)[number]) => ({
            product_id: l.productId,
            variant_id: l.variantId,
            quantity: l.quantity,
            menu_date: l.menuDate,
          });
          const direct = lines.filter((l) => l.direct);
          const inApp = lines.filter((l) => !l.direct);

          let directOrders = 0;
          if (direct.length) {
            const placed = await supabase.rpc("create_direct_orders", { _items: direct.map(item), _delivery: deliveryData });
            refuseOnRule(placed.error);
            const ids = (placed.data as { order_ids?: unknown } | null)?.order_ids;
            directOrders = Array.isArray(ids) ? ids.length : 1;
          }
          if (!inApp.length) return { directOrders, payment: null, problem: null };

          const started = await supabase.functions.invoke("initialize-payment", { body: { items: inApp.map(item), deliveryData } });
          const body = started.data as { reference?: string; authorization_url?: string; amount?: number; error?: string } | null;
          if (started.error || body?.error || !body?.reference || !body.authorization_url) {
            const reason = body?.error ?? (await functionRefusal(started.error, "The payment could not be started. Try again."));
            if (!directOrders) throw apiError(400, reason);
            return { directOrders, payment: null, problem: reason };
          }
          return {
            directOrders,
            payment: { reference: body.reference, url: body.authorization_url, amount: Number(body.amount ?? cart.payInApp) },
            problem: null,
          };
        },
      }),
    ),
  },
});
