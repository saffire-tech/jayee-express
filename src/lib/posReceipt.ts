import { jsPDF } from "jspdf";

export interface ReceiptItem { name: string; color?: string | null; size?: string | null; material?: string | null; unit_price: number; quantity: number; line_total: number }
export interface ReceiptData {
  storeName: string; storePhone?: string | null; storeLocation?: string | null;
  receiptNumber: number; createdAt: string; items: ReceiptItem[];
  subtotal: number; discount: number; total: number; paymentMethod: string;
  amountReceived?: number | null; changeDue: number; customerName?: string | null; customerPhone?: string | null;
}

export const PAYMENT_LABELS: Record<string, string> = { cash: "Cash", momo: "Mobile Money", card: "Card" };
const c = (n: number) => `GHS ${Number(n).toFixed(2)}`;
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

export function receiptPdf(r: ReceiptData): jsPDF {
  const height = 120 + r.items.length * 10;
  const doc = new jsPDF({ unit: "mm", format: [80, height] });
  let y = 10;
  const center = (t: string, size = 9, bold = false) => { doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(size); doc.text(t, 40, y, { align: "center" }); y += size * 0.5 + 1.5; };
  const row = (l: string, rgt: string, bold = false) => { doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(9); doc.text(l, 5, y); doc.text(rgt, 75, y, { align: "right" }); y += 5; };
  const rule = () => { doc.setLineDashPattern([1, 1], 0); doc.line(5, y - 2, 75, y - 2); y += 2; };
  center(r.storeName, 13, true);
  if (r.storeLocation) center(r.storeLocation, 8);
  if (r.storePhone) center(`Tel: ${r.storePhone}`, 8);
  y += 2;
  center(`Receipt ${receiptNo(r.receiptNumber)}`, 9, true);
  center(new Date(r.createdAt).toLocaleString(), 8);
  if (r.customerName) center(`Customer: ${r.customerName}${r.customerPhone ? ` (${r.customerPhone})` : ""}`, 8);
  y += 2; rule();
  r.items.forEach((i) => {
    const name = doc.splitTextToSize(`${i.quantity} x ${i.name}`, 48);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9);
    doc.text(name, 5, y); doc.text(c(i.line_total), 75, y, { align: "right" });
    y += name.length * 4;
    const v = variantText(i);
    if (v) { doc.setFontSize(7); doc.text(v, 7, y); y += 4; }
    y += 1;
  });
  rule();
  row("Subtotal", c(r.subtotal));
  if (r.discount > 0) row("Discount", `-${c(r.discount)}`);
  row("TOTAL", c(r.total), true);
  row("Paid by", PAYMENT_LABELS[r.paymentMethod] ?? r.paymentMethod);
  if (r.paymentMethod === "cash") { row("Received", c(r.amountReceived ?? r.total)); row("Change", c(r.changeDue)); }
  y += 4; center("Thank you for shopping with us!", 8);
  center("Powered by Jayee Express", 7);
  return doc;
}
