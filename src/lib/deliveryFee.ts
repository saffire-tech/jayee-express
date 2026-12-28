/** Store-run delivery pricing. Mirrors public.delivery_fee_for (and delivery_fee_for_km for Ghana) in the database. */
export interface DeliveryRates {
  /** Fee for the first km. */
  base: number;
  /** Fee for each additional km (partial km rounded up). */
  perKm: number;
  /** How far the rider may move the suggested fee, up or down. */
  adjust: number;
}

export const GHANA_DELIVERY_RATES: DeliveryRates = { base: 12, perKm: 2, adjust: 3 };
/** Starting Kenyan values; the live ones are admin-set in platform_settings (delivery_*_ke). */
export const KENYA_DEFAULT_DELIVERY_RATES: DeliveryRates = { base: 100, perKm: 20, adjust: 30 };

export const DELIVERY_BASE_FEE = GHANA_DELIVERY_RATES.base;
export const DELIVERY_PER_EXTRA_KM = GHANA_DELIVERY_RATES.perKm;
export const RIDER_ADJUST_LIMIT = GHANA_DELIVERY_RATES.adjust;
export const RIDER_WEEKLY_FEE = 0.02;

export const KENYA_DELIVERY_SETTING_KEYS = ["delivery_base_fee_ke", "delivery_per_km_ke", "delivery_adjust_ke"] as const;

/** Kenyan rates from platform settings rows, falling back to the starting values for anything missing or invalid. */
export function kenyaRatesFromSettings(rows: { key: string; value: string }[] | null | undefined): DeliveryRates {
  const read = (key: string, fallback: number) => {
    const raw = rows?.find((r) => r.key === key)?.value;
    const n = raw != null && /^\d+(\.\d+)?$/.test(raw.trim()) ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : fallback;
  };
  return {
    base: read("delivery_base_fee_ke", KENYA_DEFAULT_DELIVERY_RATES.base),
    perKm: read("delivery_per_km_ke", KENYA_DEFAULT_DELIVERY_RATES.perKm),
    adjust: read("delivery_adjust_ke", KENYA_DEFAULT_DELIVERY_RATES.adjust),
  };
}

/** Base fee for the first km + the per-km fee for each additional km (partial km rounded up). Ghana: ₵12 + ₵2. */
export function suggestedDeliveryFee(km: number, rates: DeliveryRates = GHANA_DELIVERY_RATES): number {
  const whole = Math.ceil(Math.max(0, km));
  return rates.base + rates.perKm * Math.max(0, whole - 1);
}

/** Rider may move the suggested fee by up to the adjust limit (Ghana: ±₵3), never below 0. */
export function isValidRiderFee(suggested: number, fee: number, rates: DeliveryRates = GHANA_DELIVERY_RATES): boolean {
  return Number.isFinite(fee) && fee >= 0 && Math.abs(fee - suggested) <= rates.adjust + 1e-9;
}

export function riderFeeRange(suggested: number, rates: DeliveryRates = GHANA_DELIVERY_RATES): { min: number; max: number } {
  return { min: Math.max(0, suggested - rates.adjust), max: suggested + rates.adjust };
}
