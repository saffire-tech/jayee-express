import { describe, it, expect } from 'vitest';
import { suggestedDeliveryFee, isValidRiderFee, riderFeeRange } from './deliveryFee';

describe('suggestedDeliveryFee', () => {
  it('charges ₵12 for the first km', () => {
    expect(suggestedDeliveryFee(0.4)).toBe(12);
    expect(suggestedDeliveryFee(1)).toBe(12);
  });
  it('adds ₵2 per additional km (5 km = ₵20)', () => {
    expect(suggestedDeliveryFee(5)).toBe(20);
    expect(suggestedDeliveryFee(4.2)).toBe(20);
  });
});

describe('rider adjustment', () => {
  it('allows up to ±₵3 of the suggestion', () => {
    expect(isValidRiderFee(20, 23)).toBe(true);
    expect(isValidRiderFee(20, 17)).toBe(true);
    expect(isValidRiderFee(20, 23.5)).toBe(false);
    expect(isValidRiderFee(20, 16)).toBe(false);
  });
  it('never goes below ₵0', () => {
    expect(riderFeeRange(2)).toEqual({ min: 0, max: 5 });
    expect(isValidRiderFee(2, -1)).toBe(false);
  });
});

import { GHANA_DELIVERY_RATES, kenyaRatesFromSettings, KENYA_DEFAULT_DELIVERY_RATES, riderFeeRange as range, suggestedDeliveryFee as fee } from "./deliveryFee";

describe("delivery fees by country", () => {
  it("keeps Ghana at ₵12 + ₵2/km ± ₵3", () => {
    expect(GHANA_DELIVERY_RATES).toEqual({ base: 12, perKm: 2, adjust: 3 });
    expect(fee(3.2)).toBe(18);
  });
  it("uses Kenya's own values: KSh 100 first km, KSh 20 each extra km, ± KSh 30", () => {
    expect(fee(1, KENYA_DEFAULT_DELIVERY_RATES)).toBe(100);
    expect(fee(3.2, KENYA_DEFAULT_DELIVERY_RATES)).toBe(160);
    expect(range(160, KENYA_DEFAULT_DELIVERY_RATES)).toEqual({ min: 130, max: 190 });
  });
  it("reads admin-set Kenyan values and ignores invalid ones", () => {
    expect(kenyaRatesFromSettings([{ key: "delivery_base_fee_ke", value: "150" }, { key: "delivery_per_km_ke", value: "abc" }]))
      .toEqual({ base: 150, perKm: 20, adjust: 30 });
  });
});
