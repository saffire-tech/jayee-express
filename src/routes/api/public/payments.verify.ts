import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/payments/verify")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "verifyPayment",
        input: z.object({ reference: z.string().min(4).max(100) }),
        output: z.object({
          state: z.enum(["paid", "pending", "failed"]),
          message: z.string(),
        }),
        handler: async ({ input, supabase }) => {
          // The same check the website runs: it confirms with the payment provider and places the orders once.
          const checked = await supabase.functions.invoke("verify-payment", { body: { reference: input.reference } });
          if (checked.error) throw checked.error;
          const body = checked.data as { verified?: boolean; status?: string; message?: string } | null;
          if (body?.verified) return { state: "paid" as const, message: "Payment received." };
          if (body?.status === "pending") return { state: "pending" as const, message: body.message ?? "Waiting for you to complete the payment." };
          return { state: "failed" as const, message: body?.message ?? "Payment was not completed. You were not charged." };
        },
      }),
    ),
  },
});
