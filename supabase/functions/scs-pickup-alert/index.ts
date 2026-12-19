import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
const schema = z.object({
  event_id: z.string().uuid(),
  token: z.string().uuid(),
});
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
const h = (s: unknown) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response("ok", { headers: corsHeaders });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Invalid event" }, 400);
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const { data: e } = await admin
    .from("scs_pickup_events")
    .select("*")
    .eq("id", parsed.data.event_id)
    .eq("token", parsed.data.token)
    .maybeSingle();
  if (!e) return json({ error: "Unauthorized" }, 401);
  if (e.email_sent && e.push_sent) return json({ ok: true });
  const cutoff = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { data: claim } = await admin
    .from("scs_pickup_events")
    .update({ claimed_at: new Date().toISOString(), attempts: e.attempts + 1 })
    .eq("id", e.id)
    .or(`claimed_at.is.null,claimed_at.lt.${cutoff}`)
    .select("id")
    .maybeSingle();
  if (!claim) return json({ ok: true });
  try {
    const { data: o, error } = await admin
      .from("orders")
      .select(
        "*,stores(name),order_items(quantity,price,serving_style,color,size,products(name))",
      )
      .eq("id", e.order_id)
      .single();
    if (error || !o.scs_code || o.status !== "completed")
      throw new Error("Order not ready");
    const body = `${o.scs_code} is ready. Come and pick up your food from SMSH Catering Services.`;
    if (!e.push_sent) {
      const { data: pushResult, error: pushError } =
        await admin.functions.invoke("send-push-notification", {
          body: {
            user_id: o.buyer_id,
            notification: {
              title: "SCS food ready for pickup",
              body,
              data: { type: "order", orderId: o.id, url: "/purchases" },
            },
          },
        });
      if (!pushError && Number(pushResult?.sent || 0) > 0)
        await admin
          .from("scs_pickup_events")
          .update({ push_sent: true })
          .eq("id", e.id);
    }
    if (!e.email_sent) {
      const { data: u } = await admin.auth.admin.getUserById(o.buyer_id);
      if (!u.user?.email) throw new Error("Customer email unavailable");
      const items = o.order_items
        .map(
          (i: any) =>
            `<li>${h(i.quantity)} × ${h(i.products?.name)} ${h(i.color)} ${h(i.size)} · ${i.serving_style === "eat_in" ? "Eat in" : "Package"} · GH¢${(Number(i.price) * i.quantity).toFixed(2)}</li>`,
        )
        .join("");
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `scs-pickup-${e.id}`,
        },
        body: JSON.stringify({
          from: "Jayee Express <support@jayeeexpress.com>",
          to: [u.user.email],
          subject: `SCS food ready for pickup · ${o.scs_code}`,
          html: `<h1>Your food is ready</h1><p>${h(body)}</p><p>Order date: ${h(o.scs_date)}</p><ul>${items}</ul><p>Total: GH¢${Number(o.total_amount).toFixed(2)}</p><a href="https://jayeeexpress.com/purchases">View your order</a>`,
        }),
      });
      if (!response.ok) throw new Error("Pickup email delivery failed");
      await admin
        .from("scs_pickup_events")
        .update({ email_sent: true })
        .eq("id", e.id);
    }
    await admin
      .from("scs_pickup_events")
      .update({ claimed_at: null })
      .eq("id", e.id);
    return json({ ok: true });
  } catch {
    await admin
      .from("scs_pickup_events")
      .update({ claimed_at: null })
      .eq("id", e.id);
    return json({ error: "Pickup alert will retry" }, 500);
  }
});
