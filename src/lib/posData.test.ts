import { describe, it, expect } from "vitest";
import { posInputSchema } from "./posData";

const sale = {
  _store_id: "00000000-0000-4000-8000-000000000001", _request_id: "00000000-0000-4000-8000-000000000002",
  _items: [{ product_id: "00000000-0000-4000-8000-000000000003", variant_id: null, quantity: 1 }],
  _discount: 0, _discount_mode: "amount", _payment_method: "cash", _amount_received: 20, _customer_name: "", _customer_phone: "",
};
describe("POS sale validation", () => {
  it("requires a stable identifier for safe sale retries", () => expect(posInputSchema.safeParse({ ...sale, _request_id: undefined }).success).toBe(false));
  it("requires at least one item to process an order", () => expect(posInputSchema.safeParse({ ...sale, _items: [] }).success).toBe(false));
  it("rejects zero quantities so stock cannot be forged", () => expect(posInputSchema.safeParse({ ...sale, _items: [{ ...sale._items[0], quantity: 0 }] }).success).toBe(false));
  it("rejects nonfinite amounts", () => expect(posInputSchema.safeParse({ ...sale, _amount_received: Infinity }).success).toBe(false));
  it("accepts recorded cash, MoMo and card counter payments", () => {
    for (const _payment_method of ["cash", "momo", "card"]) expect(posInputSchema.safeParse({ ...sale, _payment_method }).success).toBe(true);
  });
});
