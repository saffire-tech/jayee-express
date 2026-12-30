import { haversineDistance } from "./distance";
import { GHANA_DELIVERY_RATES, suggestedDeliveryFee, type DeliveryRates } from "./deliveryFee";
import { accraIsoDow, foodOrderDates, WEEKDAYS } from "./menuDays";

/** Buyers may cancel a pending order for this long after placing it. */
export const CANCEL_WINDOW_MS = 15 * 60 * 1000;

/** "Red · L · Cotton" from whichever parts a variety has, or null when it has none. */
export function choiceLabel(v: { color?: string | null; size?: string | null; material?: string | null } | null | undefined): string | null {
  const parts = [v?.color, v?.size, v?.material].map((p) => p?.trim()).filter((p): p is string => !!p);
  return parts.length ? parts.join(" · ") : null;
}

/** When a buyer's right to cancel ends, or null when the order can no longer be cancelled by them. */
export function cancelDeadline(status: string, createdAt: string, now = Date.now()): string | null {
  if (status !== "pending") return null;
  const end = new Date(createdAt).getTime() + CANCEL_WINDOW_MS;
  return Number.isFinite(end) && end > now ? new Date(end).toISOString() : null;
}

/** Why delivery cannot be chosen for these shops, or null when every shop can deliver. */
export function deliveryBlock(shops: { name: string; delivers: boolean; hasPin: boolean }[]): string | null {
  if (!shops.length) return "Your cart is empty.";
  const off = shops.filter((s) => !s.delivers).map((s) => s.name);
  if (off.length) return `${off.join(", ")} ${off.length > 1 ? "offer" : "offers"} pickup only.`;
  const unpinned = shops.filter((s) => !s.hasPin).map((s) => s.name);
  if (unpinned.length) return `${unpinned.join(", ")} ${unpinned.length > 1 ? "have" : "has"} not set a shop location yet, so only pickup is available.`;
  return null;
}

/** Each shop sends its own rider, so the estimate is per shop, from the shop to the buyer. */
export function deliveryEstimate(
  shops: { name: string; latitude: number; longitude: number }[],
  latitude: number,
  longitude: number,
  rates: DeliveryRates = GHANA_DELIVERY_RATES,
) {
  const perShop = shops.map((s) => {
    const km = haversineDistance(s.latitude, s.longitude, latitude, longitude);
    return { name: s.name, km: Math.round(km * 10) / 10, fee: suggestedDeliveryFee(km, rates) };
  });
  return { shops: perShop, total: perShop.reduce((sum, s) => sum + s.fee, 0), adjust: rates.adjust };
}

/** "Today", "Tomorrow" or "Wed 31" for an order date, read in Accra time. */
export function orderDateLabel(isoDate: string, from = new Date()): string {
  const today = from.toISOString().slice(0, 10);
  const next = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate() + 1)).toISOString().slice(0, 10);
  if (isoDate === today) return "Today";
  if (isoDate === next) return "Tomorrow";
  const day = new Date(`${isoDate}T12:00:00Z`);
  return `${WEEKDAYS[accraIsoDow(day) - 1]?.short ?? ""} ${day.getUTCDate()}`.trim();
}

/** The days a dish can be ordered for, with the label the buyer sees. Empty for things that are not menu dishes. */
export function orderDateChoices(menuDays: number[] | null | undefined, from = new Date(), country?: string) {
  if (!menuDays?.length) return [];
  return foodOrderDates(menuDays, from, country).map((d) => ({ date: d.date, label: orderDateLabel(d.date, from) }));
}

/** The four states an order can be in; older rows with other words are read as the nearest one. */
export function orderStatus(status: string): "pending" | "confirmed" | "completed" | "cancelled" {
  if (status === "confirmed" || status === "completed" || status === "cancelled") return status;
  if (status === "delivered") return "completed";
  return status === "preparing" ? "confirmed" : "pending";
}

/** Where a delivery stands, in the buyer's words. */
export function deliveryStage(deliveryStatus: string | null | undefined): string | null {
  switch (deliveryStatus) {
    case "pending": return "Waiting for the shop's rider";
    case "accepted": return "A rider has your order";
    case "picked_up": return "Picked up from the shop";
    case "in_transit": return "On the way to you";
    case "delivered": return "Delivered";
    case "confirmed": return "Received";
    default: return null;
  }
}

/** A purchase is an order the buyer paid for or received, and that was not cancelled: only these get a receipt. */
export function isPurchase(order: { status: string; payment_status: string | null }): boolean {
  const status = orderStatus(order.status);
  if (status === "cancelled") return false;
  return status === "completed" || order.payment_status === "paid" || order.payment_status === "paid_direct";
}
