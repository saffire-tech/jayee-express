import { describe, it, expect, vi } from "vitest";
import { finalizeSuccessfulPayment } from "../../supabase/functions/_shared/payment-finalize";

describe("rider payment activation", () => {
  const attempt = { reference: "rider-test", kind: "rider_subscription", payload: { weeks: 1, weekly_fee: 0.02 } };

  it("finalizes a GH¢0.02 payment through the atomic subscription transaction", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { already: false }, error: null });
    const result = await finalizeSuccessfulPayment({ rpc }, attempt, 0.02);
    expect(rpc).toHaveBeenCalledWith("finalize_rider_subscription", { _reference: "rider-test", _amount: 0.02 });
    expect(result).toMatchObject({ finalized: true, already: false });
  });

  it("does not report activation when subscription storage fails", async () => {
    const update = vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
    const supabase = {
      rpc: vi.fn().mockResolvedValue({ data: null, error: { message: "Subscription storage failed" } }),
      from: vi.fn().mockReturnValue({ update }),
    };
    await expect(finalizeSuccessfulPayment(supabase, attempt, 0.02)).rejects.toThrow("Subscription storage failed");
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ last_error: "Subscription storage failed" }));
    expect(update.mock.calls[0]?.[0]).not.toHaveProperty("status");
  });

  it("reports repeat verification without granting another week", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { already: true }, error: null });
    expect(await finalizeSuccessfulPayment({ rpc }, attempt, 0.02)).toMatchObject({ finalized: true, already: true });
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});