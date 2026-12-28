import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";
import { OrderCard } from "@/lib/api-schemas/shopping";
import { ORDER_COLUMNS, type OrderRow, toOrderCard } from "@/lib/orders.server";

export const Route = createFileRoute("/api/public/orders")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listOrders",
        output: z.object({ orders: z.array(OrderCard) }),
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase
            .from("orders")
            .select(ORDER_COLUMNS)
            .eq("buyer_id", userId)
            .order("created_at", { ascending: false })
            .limit(100);
          if (error) throw error;
          return { orders: ((data ?? []) as unknown as OrderRow[]).map(toOrderCard) };
        },
      }),
    ),
  },
});
