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
