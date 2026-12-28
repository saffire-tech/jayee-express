import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { GHANA_DELIVERY_RATES, KENYA_DEFAULT_DELIVERY_RATES, KENYA_DELIVERY_SETTING_KEYS, kenyaRatesFromSettings, type DeliveryRates } from "@/lib/deliveryFee";

/** The suggested rider-fee rates for the viewer's country; Kenya's are admin-set. */
export function useDeliveryRates(): DeliveryRates {
  const { country } = useAuth();
  const [kenya, setKenya] = useState<DeliveryRates>(KENYA_DEFAULT_DELIVERY_RATES);

  useEffect(() => {
    if (country !== "KE") return;
    let cancelled = false;
    supabase.from("platform_settings").select("key, value").in("key", [...KENYA_DELIVERY_SETTING_KEYS]).then(({ data }) => {
      if (!cancelled) setKenya(kenyaRatesFromSettings(data));
    });
    return () => { cancelled = true; };
  }, [country]);

  return country === "KE" ? kenya : GHANA_DELIVERY_RATES;
}
