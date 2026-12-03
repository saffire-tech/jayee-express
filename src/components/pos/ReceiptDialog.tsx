import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, Printer, Share2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { PAYMENT_LABELS, receiptNo, receiptPdf, receiptText, type ReceiptData } from "@/lib/posReceipt";

interface Props { receipt: ReceiptData | null; onClose: () => void }

const ReceiptDialog = ({ receipt, onClose }: Props) => {
  if (!receipt) return null;
  const r = receipt;
  const fileName = `receipt-${receiptNo(r.receiptNumber).slice(1)}.pdf`;

  const download = () => receiptPdf(r).save(fileName);
  const print = () => {
    const url = receiptPdf(r).output("bloburl");
    const w = window.open(url as unknown as string);
    if (w) w.addEventListener("load", () => w.print());
  };
  const share = async () => {
    const text = receiptText(r);
    try {
      const file = new File([receiptPdf(r).output("blob")], fileName, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text, title: `Receipt ${receiptNo(r.receiptNumber)}` }); return; }
      if (navigator.share) { await navigator.share({ text, title: `Receipt ${receiptNo(r.receiptNumber)}` }); return; }
      await navigator.clipboard.writeText(text); toast.success("Receipt copied");
    } catch (e: any) { if (e?.name !== "AbortError") toast.error("Couldn't share receipt"); }
  };
  const whatsapp = () => {
    const phone = (r.customerPhone || "").replace(/\D/g, "").replace(/^0/, "233");
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(receiptText(r))}`, "_blank");
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Receipt {receiptNo(r.receiptNumber)}</DialogTitle></DialogHeader>
        <div className="rounded-lg border border-dashed border-border p-4 text-sm space-y-2 bg-muted/30">
          <div className="text-center">
            <p className="font-bold text-base">{r.storeName}</p>
            <p className="text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleString()}</p>
            {r.customerName && <p className="text-xs">Customer: {r.customerName}</p>}
          </div>
          <div className="border-t border-dashed border-border pt-2 space-y-1">
            {r.items.map((i, idx) => (
              <div key={idx} className="flex justify-between gap-2">
                <span>{i.quantity} × {i.name}{[i.color, i.size, i.material].filter(Boolean).length ? <span className="text-xs text-muted-foreground"> ({[i.color, i.size, i.material].filter(Boolean).join(" / ")})</span> : null}</span>
                <span className="shrink-0">₵{Number(i.line_total).toFixed(2)}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-dashed border-border pt-2 space-y-1">
            <div className="flex justify-between"><span>Subtotal</span><span>₵{r.subtotal.toFixed(2)}</span></div>
            {r.discount > 0 && <div className="flex justify-between"><span>Discount</span><span>-₵{r.discount.toFixed(2)}</span></div>}
            <div className="flex justify-between font-bold text-base"><span>Total</span><span>₵{r.total.toFixed(2)}</span></div>
            <div className="flex justify-between text-muted-foreground"><span>Paid by</span><span>{PAYMENT_LABELS[r.paymentMethod]}</span></div>
            {r.paymentMethod === "cash" && <div className="flex justify-between text-muted-foreground"><span>Change</span><span>₵{r.changeDue.toFixed(2)}</span></div>}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={print}><Printer className="h-4 w-4 mr-2" />Print</Button>
          <Button variant="outline" onClick={download}><Download className="h-4 w-4 mr-2" />PDF</Button>
          <Button variant="outline" onClick={whatsapp}><MessageCircle className="h-4 w-4 mr-2" />WhatsApp</Button>
          <Button onClick={share}><Share2 className="h-4 w-4 mr-2" />Share</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
export default ReceiptDialog;
