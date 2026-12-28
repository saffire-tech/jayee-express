import { describe, it, expect } from "vitest";
import { buildCombos, rowsToSave } from "./variantCombos";

describe("variant combos", () => {
  it("2 colours x 3 sizes makes 6 rows", () => {
    expect(buildCombos(["Black", "White"], ["40", "41", "42"], [], 5)).toHaveLength(6);
  });
  it("keeps stock and price of existing rows when choices change", () => {
    const first = buildCombos(["Black"], ["40"], [], 5);
    first[0]!.stock = 9; first[0]!.price = 120;
    const next = buildCombos(["Black", "Red"], ["40"], first, 5);
    expect(next[0]).toMatchObject({ color: "Black", size: "40", stock: 9, price: 120 });
    expect(next[1]).toMatchObject({ color: "Red", stock: 5 });
  });
  it("switched-off rows are not saved", () => {
    const rows = buildCombos(["Black"], ["40", "41"], [], 1);
    rows[1]!.enabled = false;
    expect(rowsToSave(rows)).toEqual([expect.objectContaining({ size: "40" })]);
    expect(rowsToSave(rows)[0]).not.toHaveProperty("enabled");
  });
});
