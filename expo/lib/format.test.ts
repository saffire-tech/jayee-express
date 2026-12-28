import { expect, test } from "bun:test";

import { directPayName, formatMoney, setAppCountry } from "./format";

test("Ghana amounts are in cedis", () => {
  expect(formatMoney(270)).toBe("₵270");
  expect(formatMoney(1250)).toBe("₵1,250");
  expect(formatMoney(12.5)).toBe("₵12.50");
  expect(directPayName()).toBe("MoMo");
});

test("Kenya amounts are in shillings and direct payment is M-Pesa", () => {
  setAppCountry("KE");
  expect(formatMoney(1250)).toBe("KSh 1,250");
  expect(formatMoney(12.5)).toBe("KSh 12.50");
  expect(directPayName()).toBe("M-Pesa");
  expect(formatMoney(5, "GH")).toBe("₵5");
  setAppCountry("GH");
});
