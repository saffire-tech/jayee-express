const esc = (s: unknown) => String(s ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

interface DeviceCheck { userId: string; deviceHash: string; userAgent: string | null; ip: string }

/** Records the device for the user; emails a security alert the first time it is seen. */
export async function recordDevice({ userId, deviceHash, userAgent, ip }: DeviceCheck) {
  const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");
  const { data: existing } = await admin.from("user_known_devices").select("id")
    .eq("user_id", userId).eq("device_hash", deviceHash).maybeSingle();
  if (existing) {
    await admin.from("user_known_devices").update({ last_seen_at: new Date().toISOString() }).eq("id", existing.id);
    return { known: true, notified: false };
  }
  await admin.from("user_known_devices").insert({ user_id: userId, device_hash: deviceHash, user_agent: userAgent, ip });

  const resendKey = process.env["RESEND_API_KEY"];
  const { data: userData } = await admin.auth.admin.getUserById(userId);
  const user = userData?.user;
  if (resendKey && user?.email) {
    const when = new Date().toLocaleString("en-GB", { timeZone: "Africa/Accra" });
    const fullName: unknown = user.user_metadata?.["full_name"];
    const html = `
        <div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;padding:24px;color:#111">
          <h2 style="color:#f97316">New sign-in to your Jayee Express account</h2>
          <p>Hi${fullName ? ` ${esc(fullName)}` : ""},</p>
          <p>We noticed a sign-in from a device we haven't seen before:</p>
          <div style="background:#f6f6f6;border-radius:8px;padding:14px;margin:16px 0;font-size:14px;line-height:1.5">
            <div><strong>Device:</strong> ${esc(userAgent || "Unknown device")}</div>
            <div><strong>IP:</strong> ${esc(ip)}</div>
            <div><strong>When:</strong> ${esc(when)} (Accra time)</div>
          </div>
          <p>If this was you, no action is needed.</p>
          <p>If you don't recognise this activity, change your password immediately and review your account.</p>
          <p style="margin-top:24px;color:#666;font-size:12px">— Jayee Express Security</p>
        </div>`;
    try {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "Jayee Express <support@jayeeexpress.com>",
          to: [user.email],
          subject: "New device signed into your Jayee Express account",
          html,
        }),
      });
    } catch (e) {
      console.error("resend error", e instanceof Error ? e.message : "unknown");
    }
  }
  return { known: false, notified: true };
}
