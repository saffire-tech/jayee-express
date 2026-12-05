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
