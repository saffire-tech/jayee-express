// Kenya: fees are priced in KSh, but the Paystack account only accepts cedis,
// so cards are charged the cedi equivalent at the admin-set rate (platform_settings.kes_per_ghs).

/** "KSh " or "₵" in front of an amount, by country. */
export const cur = (country?: string | null): string => (country === "KE" ? "KSh " : "₵");

/** The cedi amount to charge a card for a Kenyan fee; throws a customer-readable message when the rate is not set. */
// deno-lint-ignore no-explicit-any
export async function kenyaCardCharge(admin: any, amountKes: number): Promise<{ amountGhs: number; kesPerGhs: number }> {
  const { data } = await admin.from("platform_settings").select("value").eq("key", "kes_per_ghs").maybeSingle();
  const kesPerGhs = Number(data?.value);
  if (!Number.isFinite(kesPerGhs) || kesPerGhs <= 0) {
    throw new Error("Card payments for Kenya are not set up yet. Please try again later.");
  }
  const amountGhs = Math.round((amountKes / kesPerGhs) * 100) / 100;
  if (!(amountGhs > 0)) throw new Error("This fee is too small to charge by card.");
  return { amountGhs, kesPerGhs };
}
