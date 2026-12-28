/** Countries Shodel runs in. Each has its own currency and mobile money networks, and their data never mixes. */
export const COUNTRIES = [
  { id: "GH", name: "Ghana", currency: "GHS", symbol: "₵", description: "Prices in Ghana cedis (₵)" },
  { id: "KE", name: "Kenya", currency: "KES", symbol: "KSh", description: "Prices in Kenyan shillings (KSh)" },
] as const;

export type Country = (typeof COUNTRIES)[number]["id"];

export const isCountry = (value: unknown): value is Country => value === "GH" || value === "KE";

export const countryName = (country: string | null | undefined): string =>
  COUNTRIES.find((c) => c.id === country)?.name ?? "Not set";

/**
 * The country of the person looking at the app. Only ever set in the browser after
 * the page has loaded, so server rendering and the first client render both use Ghana.
 */
let viewer: Country = "GH";
export const setViewerCountry = (country: Country): void => {
  viewer = country;
};
export const viewerCountry = (): Country => viewer;

const resolve = (country?: string | null): Country => (isCountry(country) ? country : viewer);

/** What goes in front of an amount: "₵" or "KSh ". Pass the shop's or order's country when the screen mixes countries. */
export const cur = (country?: string | null): string => (resolve(country) === "KE" ? "KSh " : "₵");

/** The currency name for labels such as "Price (KSh)". */
export const curLabel = (country?: string | null): string => (resolve(country) === "KE" ? "KSh" : "₵");

export const currencyCode = (country?: string | null): "GHS" | "KES" => (resolve(country) === "KE" ? "KES" : "GHS");

/** "₵1,250.00" or "KSh 1,250.00". */
export const formatMoney = (amount: number | string | null | undefined, country?: string | null): string =>
  cur(country) +
  Number(amount ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Mobile money networks a shop can be paid on, per country. `value` is what is stored. */
export const MOBILE_MONEY: Record<Country, { value: string; label: string }[]> = {
  GH: [
    { value: "MTN", label: "MTN Mobile Money" },
    { value: "Vodafone", label: "Telecel Cash" },
    { value: "AirtelTigo", label: "AirtelTigo Money" },
  ],
  KE: [
    { value: "M-Pesa", label: "M-Pesa" },
    { value: "Airtel Money", label: "Airtel Money" },
  ],
};

/** A stored network name as customers know it. */
export function mobileMoneyLabel(provider: string | null | undefined): string {
  const p = (provider ?? "").trim();
  if (!p) return "Mobile Money";
  if (/pesa/i.test(p)) return "M-Pesa";
  if (/^airtel\s*money$/i.test(p)) return "Airtel Money";
  if (/mtn/i.test(p)) return "MTN MoMo";
  if (/voda|telecel/i.test(p)) return "Telecel Cash";
  if (/airtel|tigo/i.test(p)) return "AirtelTigo Money";
  return p;
}

/** What direct payment is called in each country. */
export const directPayName = (country?: string | null): string => (resolve(country) === "KE" ? "M-Pesa" : "MoMo");

/** Kenyan fees are shown in KSh but the card is charged in cedis at the admin's rate. */
export function kesToGhs(amountKes: number, kesPerGhs: number): number | null {
  if (!Number.isFinite(amountKes) || !Number.isFinite(kesPerGhs) || kesPerGhs <= 0) return null;
  return Math.round((amountKes / kesPerGhs) * 100) / 100;
}
