import { describe, it, expect } from "vitest";
import { chunk } from "./statusCards";

describe("status share batches", () => {
  it("splits 65 products into 30, 30, 5", () => {
    expect(chunk(Array.from({ length: 65 }, (_, i) => i)).map((b) => b.length)).toEqual([30, 30, 5]);
  });
});
