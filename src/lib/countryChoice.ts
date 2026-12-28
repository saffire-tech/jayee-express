import { supabase } from "@/integrations/supabase/client";
import { isCountry, type Country } from "@/lib/money";

const KEY = "shodel_country";
const HEADER = "x-shodel-country";

/** The country saved on this device, for visitors who are not signed in. */
export function savedCountry(): Country | null {
  try {
    const value = window.localStorage.getItem(KEY);
    return isCountry(value) ? value : null;
  } catch {
    return null;
  }
}

/** Tells the database which country a signed-out visitor is browsing; a signed-in person's locked country always wins there. */
function sendCountry(country: Country): void {
  const headers = (supabase as unknown as { rest?: { headers?: unknown } }).rest?.headers;
  if (typeof Headers !== "undefined" && headers instanceof Headers) headers.set(HEADER, country);
  else if (headers && typeof headers === "object") (headers as Record<string, string>)[HEADER] = country;
}

export function rememberCountry(country: Country): void {
  try {
    window.localStorage.setItem(KEY, country);
  } catch {
    // Private browsing: the choice lasts for this visit only.
  }
  sendCountry(country);
}

// Runs once in the browser, before any page asks for shops or products.
if (typeof window !== "undefined") {
  const saved = savedCountry();
  if (saved) sendCountry(saved);
}
