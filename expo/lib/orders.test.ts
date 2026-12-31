import { expect, test } from "bun:test";

import { statusLabel, timeLeft } from "./orders";

test("counts down the cancellation window and stops at zero", () => {
  const until = "2026-12-28T10:15:00.000Z";
  expect(timeLeft(until, new Date("2026-12-28T10:00:55.000Z").getTime())).toBe("14:05");
  expect(timeLeft(until, new Date("2026-12-28T10:15:00.000Z").getTime())).toBeUndefined();
});

test("an order state this version does not know still reads as in progress", () => {
  expect(statusLabel("__unknown__")).toBe("In progress");
  expect(statusLabel("cancelled")).toBe("Cancelled");
});

test("a shared receipt lists every item, the total and how it was paid", async () => {
  const { receiptText } = await import("./orders");
  const text = receiptText(
    {
      shopName: "Jayee Hub",
      reference: "#1a2b3c4d",
      placedAt: "2026-12-28T10:00:00.000Z",
      total: 130,
      items: [
        { name: "Sneakers", quantity: 1, price: 100, choice: "Black · 42" },
        { name: "Socks", quantity: 2, price: 15, choice: null },
      ],
      paidHow: "Paid in the app",
    },
    (amount) => `GHS ${amount.toFixed(2)}`,
  );
  expect(text).toContain("Receipt from Jayee Hub");
  expect(text).toContain("1 × Sneakers (Black · 42): GHS 100.00");
  expect(text).toContain("2 × Socks: GHS 30.00");
  expect(text).toContain("Total: GHS 130.00");
  expect(text.endsWith("Paid in the app")).toBe(true);
});

test("the Orders tab keeps only orders still in progress", async () => {
  const { isOngoing } = await import("./orders");
  expect(isOngoing("pending")).toBe(true);
  expect(isOngoing("confirmed")).toBe(true);
  expect(isOngoing("__unknown__")).toBe(true);
  expect(isOngoing("completed")).toBe(false);
  expect(isOngoing("cancelled")).toBe(false);
});
