/** Store-run delivery pricing. Mirrors public.delivery_fee_for_km in the database. */
export const DELIVERY_BASE_FEE = 12; // first km
export const DELIVERY_PER_EXTRA_KM = 2;
export const RIDER_ADJUST_LIMIT = 3;
export const RIDER_WEEKLY_FEE = 0.02;

/** ₵12 for the first km + ₵2 for each additional km (partial km rounded up). */
export function suggestedDeliveryFee(km: number): number {
  const whole = Math.ceil(Math.max(0, km));
  return DELIVERY_BASE_FEE + DELIVERY_PER_EXTRA_KM * Math.max(0, whole - 1);
}

/** Rider may move the suggested fee by up to ±₵3, never below ₵0. */
export function isValidRiderFee(suggested: number, fee: number): boolean {
  return Number.isFinite(fee) && fee >= 0 && Math.abs(fee - suggested) <= RIDER_ADJUST_LIMIT + 1e-9;
}

export function riderFeeRange(suggested: number): { min: number; max: number } {
  return { min: Math.max(0, suggested - RIDER_ADJUST_LIMIT), max: suggested + RIDER_ADJUST_LIMIT };
}
