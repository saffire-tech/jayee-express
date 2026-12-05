import { assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { assertRequestedStock } from "../_shared/inventory.ts";

Deno.test("online checkout rejects product stock depleted by walk-in POS sales", () => {
  assertThrows(() => assertRequestedStock([{ product_id: "p", quantity: 1 }], [{ id: "p", name: "Test product", stock: 0 }], []), Error, "Only 0 left");
});
Deno.test("online checkout aggregates duplicate product lines", () => {
  assertThrows(() => assertRequestedStock([{ product_id: "p", quantity: 2 }, { product_id: "p", quantity: 1 }], [{ id: "p", name: "Test product", stock: 2 }], []), Error, "Only 2 left");
});
