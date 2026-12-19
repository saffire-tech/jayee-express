export const scsDate = (at = new Date()) => at.toISOString().slice(0, 10);
export const scsIsOpen = (at = new Date()) =>
  at.getUTCHours() >= 9 && at.getUTCHours() < 14;
export const scsCharge = (subtotal: number, method: string) =>
  method === "online" ? Math.round(subtotal * 3 + Number.EPSILON) / 100 : 0;
export const scsPlateLimit = (used: number, selected: number) =>
  selected > 0 && used + selected <= 4;
