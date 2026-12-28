/** Ghana cedis the way the website shows them: ₵1,250 or ₵12.50. */
export function formatCedis(amount: number): string {
  const fixed = Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
  const [whole = "0", cents] = fixed.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `₵${grouped}${cents ? `.${cents}` : ""}`;
}
