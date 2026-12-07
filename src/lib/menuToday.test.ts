import { describe, it, expect } from "vitest";
import { isAvailableToday, onMenuTodayFilter } from "./menuDays";

const monday = new Date("2026-12-07T10:00:00Z");
const tuesday = new Date("2026-12-08T10:00:00Z");

describe("menu dish visibility by day", () => {
  it("shows a Monday dish on Monday", () => expect(isAvailableToday([1], monday)).toBe(true));
  it("hides a Monday dish on Tuesday", () => expect(isAvailableToday([1], tuesday)).toBe(false));
  it("always shows products that are not on a menu", () => expect(isAvailableToday(null, tuesday)).toBe(true));
  it("builds the query filter for today", () => expect(onMenuTodayFilter(tuesday)).toBe("menu_days.is.null,menu_days.cs.{2}"));
});
