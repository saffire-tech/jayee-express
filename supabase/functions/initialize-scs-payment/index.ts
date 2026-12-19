import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { paystackInitialize } from "../_shared/paystack.ts";
const schema = z.object({
  request_id: z.string().uuid(),
  store_id: z.string().uuid(),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid(),
        variant_id: z.string().uuid().nullable().optional(),
        quantity: z.number().int().min(1).max(4),
        serving_style: z.enum(["package", "eat_in"]),
      }),
    )
    .min(1)
    .max(4),
});
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response("ok", { headers: corsHeaders });
  try {
    const header = req.headers.get("Authorization");
    if (!header) return json({ error: "Please sign in" }, 401);
    const url = Deno.env.get("SUPABASE_URL")!;
    const client = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: header } },
    });
    const {
      data: { user },
      error: authError,
    } = await client.auth.getUser();
    if (authError || !user) return json({ error: "Please sign in" }, 401);
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return json({ error: "Invalid meal selection" }, 400);
    const b = parsed.data;
    const { data: r, error } = await client.rpc("reserve_scs_order", {
      _request_id: b.request_id,
      _store_id: b.store_id,
      _items: b.items,
      _method: "online",
    });
    if (error) throw error;
    if (r.payment_method !== "online")
      throw new Error("This selection is for manual payment");
    if (r.order_id)
      throw new Error("This order is already placed. Check your purchases.");
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const reference = `scs_${r.id.replace(/-/g, "")}`;
    const { data: existing } = await admin
      .from("payment_attempts")
      .select("status,payload")
      .eq("reference", reference)
      .maybeSingle();
    if (existing?.payload?.access_code)
      return json({
        reference,
        access_code: existing.payload.access_code,
        amount: r.subtotal + r.charge,
      });
    if (existing)
      throw new Error("This payment is being prepared. Please retry shortly.");
    const { error: insertError } = await admin
      .from("payment_attempts")
      .insert({
        reference,
        buyer_id: user.id,
        amount: Number(r.subtotal) + Number(r.charge),
        currency: "GHS",
        kind: "scs_order",
        provider: "paystack",
        status: "initialized",
        payload: { request_id: r.id },
      });
    if (insertError) throw insertError;
    const init = await paystackInitialize({
      reference,
      amountGhs: Number(r.subtotal) + Number(r.charge),
      email: user.email || `${user.id}@users.jayeeexpress.com`,
      metadata: { user_id: user.id },
    });
    if (!init.ok) {
      await admin
        .from("payment_attempts")
        .delete()
        .eq("reference", reference)
        .eq("status", "initialized");
      throw new Error(init.message);
    }
    await admin
      .from("payment_attempts")
      .update({ payload: { request_id: r.id, access_code: init.accessCode } })
      .eq("reference", reference);
    return json({
      reference,
      access_code: init.accessCode,
      amount: Number(r.subtotal) + Number(r.charge),
    });
  } catch (e) {
    return json(
      { error: e instanceof Error ? e.message : "Could not start SCS payment" },
      400,
    );
  }
});
