import { expect, test } from "bun:test";

import { formatCedis } from "./format";

test("prices are shown in Ghana cedis", () => {
  expect(formatCedis(270)).toBe("₵270");
  expect(formatCedis(1250)).toBe("₵1,250");
  expect(formatCedis(12.5)).toBe("₵12.50");
});
