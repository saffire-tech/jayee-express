import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { OrderCard } from "@/lib/api-schemas/shopping";
import { ORDER_COLUMNS, type OrderRow, toOrderCard } from "@/lib/orders.server";
import { isPurchase } from "@/lib/shopping";

export const Route = createFileRoute("/api/public/purchases")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listPurchases",
        /** The buyer's paid or completed orders, newest first: each one has a receipt. */
        output: z.object({ purchases: z.array(OrderCard) }),
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase
            .from("orders")
            .select(ORDER_COLUMNS)
            .eq("buyer_id", userId)
            .neq("status", "cancelled")
            .or("status.in.(completed,delivered),payment_status.in.(paid,paid_direct)")
            .order("created_at", { ascending: false })
            .limit(200);
          if (error) throw error;
          return { purchases: ((data ?? []) as unknown as OrderRow[]).filter(isPurchase).map(toOrderCard) };
        },
      }),
    ),
  },
});
