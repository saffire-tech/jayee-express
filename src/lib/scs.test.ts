import { describe, it, expect, vi } from "vitest";
import { scsIsOpen, scsDate, scsCharge, scsPlateLimit, SCS_STORE_PATH, storeLookup } from "./scs";
import { finalizeSuccessfulPayment } from "../../supabase/functions/_shared/payment-finalize";
describe("SCS rules", () => {
  it("finds the SCS shop independently of its name and preserves the original link", () => {
    expect(storeLookup(SCS_STORE_PATH.split('/').pop()!)).toEqual({ column: "is_scs_corner", value: true });
    expect(storeLookup("one-love-restaurant")).toEqual({ column: "is_scs_corner", value: true });
    expect(storeLookup("smsh-catering-services")).toEqual({ column: "slug", value: "smsh-catering-services" });
    expect(storeLookup("1271a9d4-a2af-4bb6-9c7e-9f9a579f1a85")).toEqual({ column: "id", value: "1271a9d4-a2af-4bb6-9c7e-9f9a579f1a85" });
    expect(storeLookup("another-restaurant")).toEqual({ column: "slug", value: "another-restaurant" });
  });
  it("opens at 9am and closes at 2pm Ghana time", () => {
    expect(scsIsOpen(new Date("2026-12-16T08:59:59Z"))).toBe(false);
    expect(scsIsOpen(new Date("2026-12-16T09:00:00Z"))).toBe(true);
    expect(scsIsOpen(new Date("2026-12-16T13:59:59Z"))).toBe(true);
    expect(scsIsOpen(new Date("2026-12-16T14:00:00Z"))).toBe(false);
  });
  it("counts at most 4 plates across orders that day", () => {
    expect(scsPlateLimit(3, 1)).toBe(true);
    expect(scsPlateLimit(3, 2)).toBe(false);
    expect(scsPlateLimit(0, 4)).toBe(true);
    expect(scsPlateLimit(0, 0)).toBe(false);
  });
  it("adds 3% only to online meals, rounded to pesewas", () => {
    expect(scsCharge(100, "online")).toBe(3);
    expect(scsCharge(25, "online")).toBe(0.75);
    expect(scsCharge(25, "direct_momo")).toBe(0);
    expect(scsCharge(0.5, "online")).toBe(0.02);
  });
  it("uses Ghana date for daily codes", () => {
    expect(scsDate(new Date("2026-12-16T23:59:59Z"))).toBe("2026-12-16");
    expect(scsDate(new Date("2026-12-17T00:00:00Z"))).toBe("2026-12-17");
  });
  it("finalizes the captured SCS request exactly once through the atomic transaction", async () => {
    const rpc = vi
      .fn()
      .mockResolvedValue({ data: { already: true }, error: null });
    expect(
      await finalizeSuccessfulPayment(
        { rpc },
        {
          kind: "scs_order",
          reference: "scs-test",
          payload: { request_id: "test-request" },
        },
        103,
      ),
    ).toMatchObject({ finalized: true, already: true });
    expect(rpc).toHaveBeenCalledWith("finish_scs_order", {
      _request_id: "test-request",
      _reference: "scs-test",
      _amount: 103,
    });
  });
  it("does not claim payment completion if SCS storage fails", async () => {
    await expect(
      finalizeSuccessfulPayment(
        {
          rpc: vi
            .fn()
            .mockResolvedValue({ error: { message: "Order save failed" } }),
        },
        {
          kind: "scs_order",
          reference: "scs-test",
          payload: { request_id: "test" },
        },
        103,
      ),
    ).rejects.toThrow("Order save failed");
  });
});
