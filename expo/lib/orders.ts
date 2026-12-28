import type { ListOrdersOutput } from "./api.gen";

export type OrderCard = ListOrdersOutput["orders"][number];

/** An order's state in the buyer's words; a state this version does not know reads as in progress. */
export function statusLabel(status: OrderCard["status"]): string {
  switch (status) {
    case "pending":
      return "Waiting for the shop";
    case "confirmed":
      return "Confirmed";
    case "completed":
      return "Completed";
    case "cancelled":
      return "Cancelled";
    default:
      return "In progress";
  }
}

/** "28 Dec, 10:40" in the phone's own format. */
export function placedLabel(iso: string): string {
  const at = new Date(iso);
  const day = at.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  const time = at.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  return `${day}, ${time}`;
}

/** Minutes and seconds left, "14:05", or undefined once the moment has passed. */
export function timeLeft(untilIso: string, now: number): string | undefined {
  const left = new Date(untilIso).getTime() - now;
  if (!(left > 0)) return undefined;
  const minutes = Math.floor(left / 60000);
  const seconds = Math.floor((left % 60000) / 1000);
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
