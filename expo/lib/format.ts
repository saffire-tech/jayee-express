export type Country = "GH" | "KE";

export const isCountry = (value: unknown): value is Country => value === "GH" || value === "KE";

/**
 * The country the app is showing. People only ever see their own country's shops,
 * so every amount on screen is in this country's currency.
 */
let appCountry: Country = "GH";
export const setAppCountry = (country: Country): void => {
  appCountry = country;
};

/** Money the way the website shows it: ₵1,250 or ₵12.50 in Ghana, KSh 1,250 in Kenya. */
export function formatMoney(amount: number, country: Country = appCountry): string {
  const fixed = Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
  const [whole = "0", cents] = fixed.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${country === "KE" ? "KSh " : "₵"}${grouped}${cents ? `.${cents}` : ""}`;
}

/** What paying a shop directly is called: MoMo in Ghana, M-Pesa in Kenya. */
export const directPayName = (country: Country = appCountry): string => (country === "KE" ? "M-Pesa" : "MoMo");
