import { describe, expect, it } from "vitest";
import { parseRiderSubscriptionFee } from "./riderSubscriptionFee";

describe("rider weekly subscription amount", () => {
  it("preserves the GH¢0.02 test amount", () => {
    expect(parseRiderSubscriptionFee("0.02")).toBe(0.02);
  });
  it("accepts the standard GH¢50.00 weekly amount", () => {
    expect(parseRiderSubscriptionFee("50.00")).toBe(50);
  });
  it("rejects invalid, nonpositive and fractional-pesewa amounts", () => {
    for (const value of ["", "0", "-1", "NaN", "Infinity", "1.001"]) {
      expect(parseRiderSubscriptionFee(value)).toBeNull();
    }
  });
});