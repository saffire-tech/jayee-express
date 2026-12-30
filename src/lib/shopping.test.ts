import { describe, expect, it } from "vitest";

import { cancelDeadline, choiceLabel, deliveryBlock, deliveryEstimate, orderDateChoices, orderStatus } from "./shopping";

describe("order cancellation window", () => {
  const placed = "2026-12-28T10:00:00.000Z";
  const at = (minutes: number) => new Date(placed).getTime() + minutes * 60_000;
  it("lets a buyer cancel a pending order for 15 minutes", () => {
    expect(cancelDeadline("pending", placed, at(14))).toBe("2026-12-28T10:15:00.000Z");
    expect(cancelDeadline("pending", placed, at(15))).toBeNull();
    expect(cancelDeadline("pending", placed, at(40))).toBeNull();
  });
  it("never lets a confirmed, completed or cancelled order be cancelled", () => {
    for (const status of ["confirmed", "completed", "cancelled"]) expect(cancelDeadline(status, placed, at(1))).toBeNull();
  });
});

describe("delivery choice", () => {
  it("is pickup only when a shop has delivery off or no map location", () => {
    expect(deliveryBlock([{ name: "A", delivers: true, hasPin: true }])).toBeNull();
    expect(deliveryBlock([{ name: "A", delivers: true, hasPin: true }, { name: "B", delivers: false, hasPin: true }])).toContain("B");
    expect(deliveryBlock([{ name: "A", delivers: true, hasPin: false }])).toContain("A");
  });
  it("estimates ₵12 for the first km and ₵2 for each km after, per shop", () => {
    // 0.02 degrees of latitude is about 2.2 km: 3 km charged, so 12 + 2 + 2.
    const one = deliveryEstimate([{ name: "A", latitude: 5.6, longitude: -0.2 }], 5.62, -0.2);
    expect(one.shops[0]?.fee).toBe(16);
    const two = deliveryEstimate([{ name: "A", latitude: 5.6, longitude: -0.2 }, { name: "B", latitude: 5.6, longitude: -0.2 }], 5.6, -0.2);
    expect(two.total).toBe(24);
  });
});

describe("options and menu days", () => {
  it("names a variety by its parts", () => {
    expect(choiceLabel({ color: "Red", size: "L", material: null })).toBe("Red · L");
    expect(choiceLabel({ color: " ", size: null })).toBeNull();
  });
  it("offers a dish only on its menu days within the next 7 days", () => {
    // Monday 28 Dec 2026; a dish served Mondays and Wednesdays.
    const days = orderDateChoices([1, 3], new Date("2026-12-28T09:00:00Z"));
    expect(days).toEqual([{ date: "2026-12-28", label: "Today" }, { date: "2026-12-30", label: "Wed 30" }]);
    expect(orderDateChoices(null)).toEqual([]);
  });
  it("reads legacy order words as one of the four states", () => {
    expect(orderStatus("delivered")).toBe("completed");
    expect(orderStatus("whatever")).toBe("pending");
  });
});

describe("purchase history", () => {
  it("lists paid or completed orders and leaves out unpaid and cancelled ones", async () => {
    const { isPurchase } = await import("./shopping");
    expect(isPurchase({ status: "pending", payment_status: "paid" })).toBe(true);
    expect(isPurchase({ status: "confirmed", payment_status: "paid_direct" })).toBe(true);
    expect(isPurchase({ status: "completed", payment_status: "pending" })).toBe(true);
    expect(isPurchase({ status: "delivered", payment_status: null })).toBe(true);
    expect(isPurchase({ status: "confirmed", payment_status: "pending" })).toBe(false);
    expect(isPurchase({ status: "pending", payment_status: "awaiting_direct" })).toBe(false);
    expect(isPurchase({ status: "cancelled", payment_status: "paid" })).toBe(false);
  });
});
