import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { recordDevice } from "./newDevice.server";

export const notifyNewDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ device_hash: z.string().min(1).max(256), user_agent: z.string().max(512).optional() }).parse(input))
  .handler(async ({ data, context }) => {
    const ip = getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() || getRequestHeader("cf-connecting-ip") || "unknown";
    return recordDevice({
      userId: context.userId,
      deviceHash: data.device_hash,
      userAgent: data.user_agent || getRequestHeader("user-agent") || null,
      ip,
    });
  });
