import { jsPDF } from "jspdf";
import { viewerCountry } from "@/lib/money";

export interface ReceiptItem { name: string; color?: string | null; size?: string | null; material?: string | null; unit_price: number; quantity: number; line_total: number }
export interface ReceiptData {
  storeName: string; storeLogo?: string | null; storePhone?: string | null; storeLocation?: string | null;
  receiptNumber: number; createdAt: string; items: ReceiptItem[];
  subtotal: number; discount: number; total: number; paymentMethod: string;
  amountReceived?: number | null; changeDue: number; customerName?: string | null; customerPhone?: string | null;
}

export const PAYMENT_LABELS: Record<string, string> = { cash: "Cash", momo: "Mobile Money", card: "Card" };
// Receipts are made by the shop owner, so the viewer's country is the shop's country.
const c = (n: number) => `${viewerCountry() === "KE" ? "KSh" : "GHS"} ${Number(n).toFixed(2)}`;
const variantText = (i: ReceiptItem) => [i.color, i.size, i.material].filter(Boolean).join(" / ");
export const receiptNo = (n: number) => `#${String(n).padStart(5, "0")}`;

export function receiptText(r: ReceiptData) {
  const lines = [
    `*${r.storeName}* — Receipt ${receiptNo(r.receiptNumber)}`,
    new Date(r.createdAt).toLocaleString(),
    r.customerName ? `Customer: ${r.customerName}` : "",
    "",
    ...r.items.map((i) => `${i.quantity} x ${i.name}${variantText(i) ? ` (${variantText(i)})` : ""} — ${c(i.line_total)}`),
    "",
    `Subtotal: ${c(r.subtotal)}`,
    r.discount > 0 ? `Discount: -${c(r.discount)}` : "",
    `*Total: ${c(r.total)}*`,
    `Paid by: ${PAYMENT_LABELS[r.paymentMethod] ?? r.paymentMethod}`,
    r.paymentMethod === "cash" && r.changeDue > 0 ? `Change: ${c(r.changeDue)}` : "",
    "",
    "Thank you for shopping with us!",
  ];
  return lines.filter((l, idx, a) => l !== "" || a[idx - 1] !== "").join("\n");
}

export function receiptPdf(r: ReceiptData, storeLogo?: string, appLogo?: string): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: [80, 297] });
  let y = 10;
  const ensureSpace = (height: number) => {
    if (y + height > 285) { doc.addPage([80, 297]); y = 10; }
  };
  const center = (text: string, size = 9, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(size);
    const lines: string[] = doc.splitTextToSize(text, 70);
    for (const line of lines) { ensureSpace(6); doc.text(line, 40, y, { align: "center" }); y += 5; }
    y += 1;
  };
  const row = (left: string, right: string, bold = false) => {
    ensureSpace(6); doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(9);
    doc.text(left, 5, y); doc.text(right, 75, y, { align: "right" }); y += 5;
  };
  const rule = () => { ensureSpace(4); doc.setLineDashPattern([1, 1], 0); doc.line(5, y - 2, 75, y - 2); y += 2; };
  if (storeLogo) { try { doc.addImage(storeLogo, "PNG", 30, y, 20, 20); y += 24; } catch { /* Store name remains available as text. */ } }
  center(r.storeName, 13, true);
  if (r.storeLocation) center(r.storeLocation, 8);
  if (r.storePhone) center(`Tel: ${r.storePhone}`, 8);
  y += 2;
  center(`Receipt ${receiptNo(r.receiptNumber)}`, 9, true);
  center(new Date(r.createdAt).toLocaleString(), 8);
  if (r.customerName) center(`Customer: ${r.customerName}`, 8);
  if (r.customerPhone) center(r.customerPhone, 8);
  y += 2; rule();
  r.items.forEach((i) => {
    doc.setFont("helvetica", "normal"); doc.setFontSize(9);
    const names: string[] = doc.splitTextToSize(`${i.quantity} x ${i.name}`, 46);
    names.forEach((line, index) => {
      ensureSpace(6); doc.setFontSize(9); doc.text(line, 5, y);
      if (index === 0) { doc.setFontSize(7); doc.text(c(i.line_total), 75, y, { align: "right" }); }
      y += 5;
    });
    const variant = variantText(i);
    if (variant) {
      doc.setFontSize(7);
      const lines: string[] = doc.splitTextToSize(variant, 65);
      lines.forEach((line) => { ensureSpace(5); doc.text(line, 7, y); y += 4; });
    }
    y += 1;
  });
  ensureSpace(45); rule();
  row("Subtotal", c(r.subtotal));
  if (r.discount > 0) row("Discount", `-${c(r.discount)}`);
  row("TOTAL", c(r.total), true);
  row("Paid by", PAYMENT_LABELS[r.paymentMethod] ?? r.paymentMethod);
  if (r.paymentMethod === "cash") { row("Received", c(r.amountReceived ?? r.total)); row("Change", c(r.changeDue)); }
  y += 4; center("Thank you for shopping with us!", 8);
  if (appLogo) {
    ensureSpace(24);
    try { doc.addImage(appLogo, "PNG", 30, y, 20, 12); y += 15; } catch { /* Keep text branding if the image cannot be embedded. */ }
  }
  center("Powered by Jayee Express", 7);
  return doc;
}
