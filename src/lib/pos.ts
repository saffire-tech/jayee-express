export type DiscountMode = "amount" | "percent";
export interface PosLine { unitPrice: number; quantity: number }

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Subtotal, discount (capped at subtotal), total and cash change for a POS cart. */
export function computePosTotals(
  lines: PosLine[],
  discountValue: number,
  mode: DiscountMode,
  amountReceived?: number,
) {
  const subtotal = r2(lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0));
  const raw = mode === "percent" ? (subtotal * Math.min(Math.max(discountValue || 0, 0), 100)) / 100 : Math.max(discountValue || 0, 0);
  const discount = r2(Math.min(raw, subtotal));
  const total = r2(subtotal - discount);
  const received = amountReceived ?? 0;
  const change = received >= total ? r2(received - total) : 0;
  const shortBy = received < total ? r2(total - received) : 0;
  return { subtotal, discount, total, change, shortBy };
}
