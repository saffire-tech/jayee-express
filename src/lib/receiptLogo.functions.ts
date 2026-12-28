import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"];
const MAX_BYTES = 6 * 1024 * 1024;

/** Signed-in fetch of a store logo from the image CDN, returned as a data URL the receipt PDF can embed. */
export const getReceiptLogo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ url: z.string().url().max(2048) }).parse(input))
  .handler(async ({ data }) => {
    const url = new URL(data.url);
    // Restrict to existing public store images, with no redirects or arbitrary network access.
    if (
      url.protocol !== "https:" || url.hostname !== "cdn.jayeeexpress.com" || url.port ||
      url.username || url.password || !url.pathname.startsWith("/stores/") || url.search
    ) throw new Error("Unsupported logo URL");
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15000) });
    if (!response.ok || !response.body) throw new Error("Could not load store logo");
    const type = response.headers.get("Content-Type")?.split(";")[0] ?? "";
    if (!ALLOWED_TYPES.includes(type)) throw new Error("Unsupported logo format");
    if (Number(response.headers.get("Content-Length")) > MAX_BYTES) throw new Error("Logo too large");
    const reader = response.body.getReader();
    let binary = "";
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_BYTES) { await reader.cancel(); throw new Error("Logo too large"); }
      for (let i = 0; i < value.length; i += 0x8000) binary += String.fromCharCode(...value.subarray(i, i + 0x8000));
    }
    return { dataUrl: `data:${type};base64,${btoa(binary)}` };
  });
