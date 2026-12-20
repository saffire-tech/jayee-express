export const SCS_STORE_PATH = "/store/scs-corner";

// Keep the menu and its original shared link independent of shop renames.
export const storeLookup = (slug: string): { column: "id" | "slug" | "is_scs_corner"; value: string | boolean } => {
  if (slug === "scs-corner" || slug === "one-love-restaurant") {
    return { column: "is_scs_corner", value: true };
  }
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);
  return { column: isUuid ? "id" : "slug", value: slug };
};

export const scsDate = (at = new Date()) => at.toISOString().slice(0, 10);
export const scsIsOpen = (at = new Date()) =>
  at.getUTCHours() >= 9 && at.getUTCHours() < 14;
export const scsCharge = (subtotal: number, method: string) =>
  method === "online" ? Math.round(subtotal * 3 + Number.EPSILON) / 100 : 0;
export const scsPlateLimit = (used: number, selected: number) =>
  selected > 0 && used + selected <= 4;
