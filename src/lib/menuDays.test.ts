import { describe, it, expect } from "vitest";
import { isOnMenu, next7Days, buildSlots, isoDow, defaultFoodOrderDate, foodOrderDates } from "./menuDays";

describe("daily menu days", () => {
  it("a dish set for Tuesday is only on the menu on Tuesdays", () => {
    expect(isOnMenu([2], "2026-12-08")).toBe(true); // Tuesday
    expect(isOnMenu([2], "2026-12-09")).toBe(false); // Wednesday
  });
  it("a dish with no days is not a menu dish", () => {
    expect(isOnMenu(null, "2026-12-08")).toBe(false);
  });
  it("customers can order today and pre-order for the rest of the week (7 days)", () => {
    const days = next7Days(new Date(2026, 11, 5));
    expect(days).toHaveLength(7);
    expect(days[0]?.date).toBe("2026-12-05");
    expect(days[6]?.date).toBe("2026-12-11");
    expect(isoDow(new Date(2026, 11, 5))).toBe(6); // Saturday
  });
});

describe("booking time slots", () => {
  it("fits whole services inside opening hours", () => {
    expect(buildSlots("08:00", "10:00", 30)).toEqual(["08:00", "08:30", "09:00", "09:30"]);
    expect(buildSlots("08:00", "09:00", 45)).toEqual(["08:00"]);
  });
});

describe("food order date selection", () => {
  const today = new Date("2026-12-09T04:03:00Z");
  it("automatically orders Wednesday food for today", () => {
    expect(defaultFoodOrderDate([3, 5], today)).toBe("2026-12-09");
  });
  it("requires a choice when unavailable today and offers only menu dates", () => {
    expect(defaultFoodOrderDate([1, 5], today)).toBeNull();
    expect(foodOrderDates([1, 5], today).map(d => d.date)).toEqual(["2026-12-11", "2026-12-14"]);
  });
  it("uses the Accra date even when the buyer's local date differs", () => {
    expect(defaultFoodOrderDate([3], new Date("2026-12-08T20:30:00-05:00"))).toBe("2026-12-09");
  });
  it("orders unrestricted restaurant food for today", () => {
    expect(defaultFoodOrderDate(null, today)).toBe("2026-12-09");
  });
});
