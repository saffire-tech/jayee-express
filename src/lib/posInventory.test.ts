import { describe, it, expect } from "vitest";
import { assertRequestedStock } from "../../supabase/functions/_shared/inventory";

describe("Shared online/POS inventory", () => {
  const product = { id: "p1", name: "Test product", stock: 2 };
  it("blocks online checkout once walk-in sales have taken all stock", () => {
    expect(() => assertRequestedStock([{ product_id: "p1", quantity: 1 }], [{ ...product, stock: 0 }], [])).toThrow("Only 0 left");
  });
  it("aggregates duplicate lines before allowing checkout", () => {
    expect(() => assertRequestedStock([{ product_id: "p1", quantity: 2 }, { product_id: "p1", quantity: 1 }], [product], [])).toThrow("Only 2 left");
  });
  it("allows checkout when the requested quantity is available", () => {
    expect(() => assertRequestedStock([{ product_id: "p1", quantity: 2 }], [product], [])).not.toThrow();
  });
  it("also protects variant stock across duplicate lines", () => {
    expect(() => assertRequestedStock([{ product_id: "p1", variant_id: "v1", quantity: 1 }, { product_id: "p1", variant_id: "v1", quantity: 1 }], [product], [{ id: "v1", product_id: "p1", stock: 1 }])).toThrow("selected variant");
  });
});
