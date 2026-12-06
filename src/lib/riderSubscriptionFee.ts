/** Positive GHS amounts with at most two decimal places, including test payments. */
export function parseRiderSubscriptionFee(value: string): number | null {
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim())) return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}