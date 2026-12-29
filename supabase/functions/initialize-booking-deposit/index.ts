import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { paystackInitialize, newReference } from "../_shared/paystack.ts";

const Body = z.object({ booking_id: z.string().uuid() });
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Please sign in" }, 401);
    const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Please sign in" }, 401);

    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: booking } = await admin.from("bookings")
      .select("id, customer_id, status, deposit_amount, created_at, store_id")
      .eq("id", parsed.data.booking_id).maybeSingle();
    if (!booking || booking.customer_id !== user.id) return json({ error: "Booking not found" }, 404);
    const { data: shop } = await admin.from("stores").select("country").eq("id", booking.store_id).maybeSingle();
    if (shop?.country === "KE") return json({ error: "Kenyan bookings do not require an in-app deposit." }, 400);
    if (booking.status !== "pending_deposit") return json({ error: "This booking is already confirmed or closed" }, 400);
    if (Date.now() - new Date(booking.created_at).getTime() > 15 * 60 * 1000) {
      return json({ error: "This place was held for 15 minutes and has expired. Please book again." }, 400);
    }
    const amount = Number(Number(booking.deposit_amount).toFixed(2));
    if (amount <= 0) return json({ error: "No deposit is needed" }, 400);

    const reference = newReference("bkd");
    const { error: attemptErr } = await admin.from("payment_attempts").insert({
      reference, buyer_id: user.id, amount, currency: "GHS", kind: "booking_deposit",
      status: "initialized", provider: "paystack", payload: { booking_id: booking.id, user_id: user.id },
    });
    if (attemptErr) return json({ error: "Could not start payment. Please try again." }, 500);

    const init = await paystackInitialize({
      email: user.email || `${user.id}@users.jayeeexpress.com`, amountGhs: amount, reference,
      metadata: { user_id: user.id, booking_id: booking.id },
    });
    if (!init.ok) {
      await admin.from("payment_attempts").update({
        status: "failed", provider_status: "init_failed", last_error: init.message, verified_at: new Date().toISOString(),
      }).eq("reference", reference);
      return json({ error: init.message }, 400);
    }
    return json({ reference, access_code: init.accessCode, authorization_url: init.authorizationUrl, amount });
  } catch (e) {
    console.error("init-booking-deposit error:", (e as Error).message);
    return json({ error: "Could not start payment" }, 500);
  }
});
