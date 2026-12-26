import { afterEach, describe, expect, it, vi } from "vitest";
import { shareReceiptFile } from "./receiptSharing";
afterEach(() => vi.unstubAllGlobals());
describe("receipt file sharing", () => {
  const file = { name: "receipt.pdf", type: "application/pdf" } as File;
  it("shares the PDF without a text-only payload", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { share, canShare: () => true });
    expect(await shareReceiptFile(file, "Receipt")).toBe("shared");
    expect(share).toHaveBeenCalledWith({ files: [file], title: "Receipt" });
  });
  it("does not fall back to text when files are unsupported", async () => {
    const share = vi.fn();
    vi.stubGlobal("navigator", { share, canShare: () => false });
    expect(await shareReceiptFile(file, "Receipt")).toBe("unsupported");
    expect(share).not.toHaveBeenCalled();
  });
  it("keeps cancellation as cancellation", async () => {
    vi.stubGlobal("navigator", { share: () => Promise.reject(new DOMException("Cancelled", "AbortError")), canShare: () => true });
    await expect(shareReceiptFile(file, "Receipt")).rejects.toMatchObject({ name: "AbortError" });
  });
});