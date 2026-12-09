import { afterEach, describe, it, expect, vi } from "vitest";
import { chunk, shareStatusFiles } from "./statusCards";

afterEach(() => vi.unstubAllGlobals());

describe("status share batches", () => {
  it("splits 65 products into 30, 30, 5", () => {
    expect(chunk(Array.from({ length: 65 }, (_, i) => i)).map((b) => b.length)).toEqual([30, 30, 5]);
  });
});

describe("prepared picture sharing", () => {
  const files = [new File(["picture"], "product.jpg", { type: "image/jpeg" })];

  it("opens sharing synchronously with the same file payload used for capability checks", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn().mockReturnValue(true);
    vi.stubGlobal("navigator", { share, canShare });
    const result = shareStatusFiles(files);
    expect(share).toHaveBeenCalledWith({ files });
    expect(canShare).toHaveBeenCalledWith({ files });
    await result;
  });

  it("keeps a blocked share retryable with the prepared files", async () => {
    const share = vi.fn().mockRejectedValueOnce(new DOMException("Blocked", "NotAllowedError")).mockResolvedValueOnce(undefined);
    vi.stubGlobal("navigator", { share, canShare: () => true });
    await expect(shareStatusFiles(files)).rejects.toMatchObject({ name: "NotAllowedError" });
    await expect(shareStatusFiles(files)).resolves.toBeUndefined();
    expect(share).toHaveBeenCalledTimes(2);
  });

  it("reports unsupported file sharing without invoking the share sheet", () => {
    const share = vi.fn();
    vi.stubGlobal("navigator", { share, canShare: () => false });
    expect(() => shareStatusFiles(files)).toThrow("File sharing is unavailable");
    expect(share).not.toHaveBeenCalled();
  });

  it("preserves cancellation rather than treating it as a failed post", async () => {
    vi.stubGlobal("navigator", { share: () => Promise.reject(new DOMException("Canceled", "AbortError")), canShare: () => true });
    await expect(shareStatusFiles(files)).rejects.toMatchObject({ name: "AbortError" });
  });
});
