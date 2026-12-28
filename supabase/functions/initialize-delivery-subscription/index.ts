import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { paystackInitialize, newReference } from "../_shared/paystack.ts";
import { kenyaCardCharge } from "../_shared/kenya.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) throw new Error("Unauthorized");

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const body = await req.json().catch(() => ({}));
    const weeksInt = Math.max(1, Math.min(12, parseInt((body as any)?.weeks) || 1));

    const { data: role } = await admin.from("user_roles").select("role")
      .eq("user_id", user.id).eq("role", "delivery").maybeSingle();
    if (!role) throw new Error("Only signed-on delivery riders can subscribe");

    const { data: riderProfile } = await admin.from("profiles").select("country").eq("user_id", user.id).maybeSingle();
    const kenya = riderProfile?.country === "KE";
    const { data: setting } = await admin.from("platform_settings").select("value")
      .eq("key", kenya ? "rider_weekly_fee_ke" : "rider_weekly_fee").maybeSingle();
    // Kenya has no built-in fee: the admin must set one in shillings first.
    const weeklyFee = kenya ? Number(setting?.value) : (Number(setting?.value ?? 50) || 50);
    if (!Number.isFinite(weeklyFee) || weeklyFee <= 0) throw new Error("The rider fee for Kenya has not been set yet.");
    const feeTotal = Number((weeklyFee * weeksInt).toFixed(2));
    // Kenyan riders pay by card, charged in cedis at the admin's rate.
    const charge = kenya ? await kenyaCardCharge(admin, feeTotal) : null;
    const totalGhs = charge ? charge.amountGhs : feeTotal;

    const metadata = {
      user_id: user.id,
      weekly_fee: weeklyFee,
      weeks: weeksInt,
      ...(charge ? { country: "KE", fee_kes: feeTotal, kes_per_ghs: charge.kesPerGhs } : {}),
    };

    let reference = newReference("jxr");
    const { error: attemptErr } = await admin.from("payment_attempts").insert({
      reference,
      buyer_id: user.id,
      amount: totalGhs,
      currency: "GHS",
      kind: "rider_subscription",
      status: "initialized",
      provider: "paystack",
      payload: metadata,
    });
    if (attemptErr) throw new Error("Could not record payment attempt. Please try again.");

    const init = await paystackInitialize({
      email: user.email || `${user.id}@users.jayeeexpress.com`,
      amountGhs: totalGhs,
      reference,
      metadata: { user_id: user.id },
      ...(kenya ? { channels: ["card"] } : {}),
    });
    if (!init.ok) {
      await admin.from("payment_attempts").update({
        status: "failed", provider_status: "init_failed", last_error: init.message,
        verified_at: new Date().toISOString(),
      }).eq("reference", reference);
      throw new Error(init.message);
    }

    return new Response(JSON.stringify({
      reference,
      access_code: init.accessCode,
      authorization_url: init.authorizationUrl,
      amount: totalGhs,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("init-rider-subscription error:", e);
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
