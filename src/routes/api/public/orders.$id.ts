import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { isUuid } from "@/lib/api-schemas/catalog";
import { OrderDetail } from "@/lib/api-schemas/shopping";
import { isDirect, momoNetwork, ORDER_COLUMNS, type OrderRow, orderReference, toOrderCard } from "@/lib/orders.server";
import { cancelDeadline, choiceLabel, deliveryStage, orderDateLabel, orderStatus } from "@/lib/shopping";

const WITH_RIDER = ["accepted", "picked_up", "in_transit", "delivered"];

export const Route = createFileRoute("/api/public/orders/$id")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getOrder",
        input: z.object({ id: z.string() }),
        output: OrderDetail,
        handler: async ({ input, supabase, userId }) => {
          if (!isUuid(input.id)) throw apiError(404, "Order not found");
          const found = await supabase.from("orders").select(ORDER_COLUMNS).eq("id", input.id).eq("buyer_id", userId).maybeSingle();
          if (found.error) throw found.error;
          const row = found.data as unknown as OrderRow | null;
          if (!row) throw apiError(404, "Order not found");
          const status = orderStatus(row.status);
          const direct = isDirect(row);
          const paid = direct ? row.payment_status === "paid_direct" : row.payment_status === "paid";

          // The shop's number is released by the database only after the shop confirms.
          let momo: z.infer<typeof OrderDetail>["payment"]["momo"] = null;
          if (direct && !paid && (status === "confirmed" || status === "completed")) {
            const details = await supabase.rpc("get_direct_payment_details", { _order_id: row.id });
            const d = Array.isArray(details.data) ? details.data[0] : null;
            if (d?.momo_number) {
              momo = {
                number: d.momo_number,
                network: momoNetwork(d.momo_provider),
                accountName: d.account_name ?? null,
                amount: Number(d.amount),
                reference: orderReference(row),
              };
            }
          }

          let riderName: string | null = null;
          let riderPhone: string | null = null;
          if (row.delivery_person_id && row.delivery_status && WITH_RIDER.includes(row.delivery_status)) {
            const contact = await supabase.rpc("get_order_contact", { _order_id: row.id });
            const c = Array.isArray(contact.data) ? contact.data[0] : null;
            riderName = c?.courier_name ?? null;
            riderPhone = c?.courier_phone ?? null;
          }

          const productIds = [...new Set(row.order_items.map((i) => i.product_id))];
          const mine = new Map<string, number>();
          if (productIds.length) {
            const reviews = await supabase.from("reviews").select("product_id, rating").eq("user_id", userId).in("product_id", productIds);
            for (const r of reviews.data ?? []) mine.set(r.product_id, r.rating);
          }
          // The same rule the database enforces: a review needs a completed or paid, non-cancelled order.
          const reviewable = !row.scs_code && status !== "cancelled" && (status === "completed" || paid);

          const note =
            status === "cancelled"
              ? direct || !paid
                ? "This order was cancelled. Nothing is owed."
                : "This order was cancelled. Your refund is being processed."
              : direct
                ? paid
                  ? "The shop confirmed your MoMo payment."
                  : status === "pending"
                    ? "You'll see the shop's MoMo number here once they confirm your order."
                    : "Send the amount to the shop's MoMo number with the reference."
                : paid
                  ? "Paid in the app."
                  : "Payment is being confirmed.";

          const finalFee = row.final_delivery_fee == null ? null : Number(row.final_delivery_fee);
          const estimate = row.suggested_delivery_fee == null ? null : Number(row.suggested_delivery_fee);
          return {
            ...toOrderCard(row),
            items: row.order_items.map((i) => ({
              id: i.id,
              productId: i.product_id,
              name: i.product?.name ?? "Product",
              imageUrl: i.product?.image_url ?? null,
              quantity: i.quantity,
              price: Number(i.price),
              choice: choiceLabel(i),
              menuDay: i.menu_date ? orderDateLabel(i.menu_date) : null,
              canReview: reviewable && !!i.product,
              myRating: mine.get(i.product_id) ?? null,
            })),
            cancelUntil: cancelDeadline(row.status, row.created_at),
            payment: { direct, paid, note, momo },
            delivery: {
              toBuyer: row.delivery_type === "delivery",
              landmark: row.delivery_landmark,
              stage: status === "cancelled" ? null : deliveryStage(row.delivery_status),
              fee: finalFee ?? estimate,
              feeIsFinal: finalFee !== null,
              riderName,
              riderPhone,
              canConfirmReceived: row.delivery_status === "delivered" && status !== "completed" && status !== "cancelled",
            },
          };
        },
      }),
    ),
  },
});
