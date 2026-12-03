import { describe, it, expect } from "vitest";
import { computePosTotals } from "./pos";

describe("computePosTotals", () => {
  const lines = [{ unitPrice: 20, quantity: 2 }, { unitPrice: 10, quantity: 1 }];
  it("sums lines into subtotal", () => expect(computePosTotals(lines, 0, "amount").subtotal).toBe(50));
  it("applies a cedi discount", () => expect(computePosTotals(lines, 5, "amount").total).toBe(45));
  it("applies a percent discount", () => expect(computePosTotals(lines, 10, "percent").total).toBe(45));
  it("never discounts below zero", () => expect(computePosTotals(lines, 80, "amount").total).toBe(0));
  it("computes cash change", () => expect(computePosTotals(lines, 0, "amount", 100).change).toBe(50));
  it("reports shortfall when cash is too little", () => expect(computePosTotals(lines, 0, "amount", 30).shortBy).toBe(20));
});
