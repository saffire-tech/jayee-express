import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { GHANA_DELIVERY_RATES, KENYA_DELIVERY_SETTING_KEYS, kenyaRatesFromSettings, type DeliveryRates } from "@/lib/deliveryFee";
import { isCountry, type Country } from "@/lib/money";

type Db = SupabaseClient<Database>;

/**
 * Whose shops a phone caller browses: a signed-in person's locked country always wins;
 * a visitor uses the country picked on their device; builds from before the split are Ghana.
 */
export async function callerCountry(supabase: Db, userId: string | null, picked: string | undefined): Promise<Country> {
  if (userId) {
    const { data } = await supabase.from("profiles").select("country").eq("user_id", userId).maybeSingle();
    if (isCountry(data?.country)) return data.country;
  }
  return isCountry(picked) ? picked : "GH";
}

/** Suggested rider-fee rates for a country; Kenya's are admin-set in platform settings. */
export async function deliveryRatesFor(supabase: Db, country: string | null | undefined): Promise<DeliveryRates> {
  if (country !== "KE") return GHANA_DELIVERY_RATES;
  const { data } = await supabase.from("platform_settings").select("key, value").in("key", [...KENYA_DELIVERY_SETTING_KEYS]);
  return kenyaRatesFromSettings(data);
}
