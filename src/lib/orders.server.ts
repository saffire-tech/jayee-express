import type { z } from "zod/v4";

import type { OrderCard } from "@/lib/api-schemas/shopping";
import { orderStatus } from "@/lib/shopping";

export const ORDER_COLUMNS =
  "id, total_amount, status, created_at, delivery_type, delivery_status, delivery_landmark, delivery_person_id, final_delivery_fee, suggested_delivery_fee, payment_method, payment_status, scs_code, store:stores(name, logo_url), order_items(id, product_id, quantity, price, color, size, material, menu_date, product:products(name, image_url))";

export type OrderRow = {
  id: string;
  total_amount: number | string;
  status: string;
  created_at: string;
  delivery_type: string;
  delivery_status: string | null;
  delivery_landmark: string | null;
  delivery_person_id: string | null;
  final_delivery_fee: number | string | null;
  suggested_delivery_fee: number | string | null;
  payment_method: string;
  payment_status: string;
  scs_code: string | null;
  store: { name: string; logo_url: string | null } | null;
  order_items: {
    id: string;
    product_id: string;
    quantity: number;
    price: number | string;
    color: string | null;
    size: string | null;
    material: string | null;
    menu_date: string | null;
    product: { name: string; image_url: string | null } | null;
  }[];
};

export const isDirect = (row: OrderRow) => row.payment_method === "direct_momo";
export const orderReference = (row: OrderRow) => row.scs_code ?? `#${row.id.slice(0, 8)}`;

/** The one thing the buyer should do or wait for next. */
export function nextStep(row: OrderRow): string | null {
  const status = orderStatus(row.status);
  if (status === "cancelled") return null;
  if (row.delivery_status === "delivered" && status !== "completed") return "Confirm you received it";
  if (isDirect(row) && row.payment_status !== "paid_direct") {
    return status === "pending" ? "Waiting for the shop to confirm" : "Pay the shop by MoMo";
  }
  return null;
}

export function toOrderCard(row: OrderRow): z.infer<typeof OrderCard> {
  const first = row.order_items[0];
  return {
    id: row.id,
    reference: orderReference(row),
    shopName: row.scs_code ? "SMSH Catering Services" : (row.store?.name ?? "Shop"),
    shopLogoUrl: row.store?.logo_url ?? null,
    total: Number(row.total_amount),
    status: orderStatus(row.status),
    placedAt: new Date(row.created_at).toISOString(),
    itemCount: row.order_items.reduce((sum, i) => sum + i.quantity, 0),
    firstItem: first?.product?.name ?? "Order",
    imageUrl: first?.product?.image_url ?? null,
    nextStep: nextStep(row),
  };
}

export function momoNetwork(provider: string | null | undefined): string {
  if (!provider) return "Mobile Money";
  if (/mtn/i.test(provider)) return "MTN MoMo";
  if (/voda|telecel/i.test(provider)) return "Telecel Cash";
  if (/airtel|tigo/i.test(provider)) return "AirtelTigo Money";
  return provider;
}
