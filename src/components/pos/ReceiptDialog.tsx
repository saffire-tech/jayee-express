import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, Printer, Share2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { getCdnImageUrl } from "@/lib/cdn";
import { PAYMENT_LABELS, receiptNo, receiptPdf, type ReceiptData } from "@/lib/posReceipt";
import jayeeLogo from "@/assets/shodel-logo.png";
import { supabase } from "@/integrations/supabase/client";
import { shareReceiptFile } from "@/lib/receiptSharing";

interface Props { receipt: ReceiptData | null; onClose: () => void }

async function loadLogo(url?: string | null, isStoreLogo = true): Promise<string | undefined> {
  if (!url) return Promise.resolve(undefined);
  let source = isStoreLogo ? getCdnImageUrl(url) : url;
  let objectUrl: string | undefined;
  if (isStoreLogo && new URL(source, window.location.origin).hostname === "cdn.jayeeexpress.com") {
    const { data, error } = await supabase.functions.invoke("receipt-logo", { body: { url: source } });
    if (error || !(data instanceof Blob)) throw new Error("Store logo could not be loaded. Please retry.");
    objectUrl = URL.createObjectURL(data);
    source = objectUrl;
  }
  try { return await new Promise((resolve, reject) => {
    const image = new Image(); image.crossOrigin = "anonymous";
    const fail = () => isStoreLogo ? reject(new Error("Store logo could not be loaded. Please retry.")) : resolve(undefined);
    const timer = setTimeout(fail, 15000);
    image.onload = () => {
      clearTimeout(timer);
      try {
        const canvas = document.createElement("canvas"); canvas.width = 160; canvas.height = 160;
        const context = canvas.getContext("2d");
        if (!context) { fail(); return; }
        const scale = Math.min(160 / image.naturalWidth, 160 / image.naturalHeight);
        const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
        context.drawImage(image, (160 - width) / 2, (160 - height) / 2, width, height);
        resolve(canvas.toDataURL("image/png"));
      } catch { fail(); }
    };
    image.onerror = () => { clearTimeout(timer); fail(); };
    image.src = source;
  }); } finally { if (objectUrl) URL.revokeObjectURL(objectUrl); }
}

const ReceiptDialog = ({ receipt, onClose }: Props) => {
  const [prepared, setPrepared] = useState<{ receipt: ReceiptData; file: File; storeLogo?: string | undefined; appLogo?: string | undefined } | null>(null);
  const [prepareError, setPrepareError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setPrepared(null);
    setPrepareError(null);
    if (receipt) {
      void Promise.all([loadLogo(receipt.storeLogo), loadLogo(jayeeLogo, false)]).then(([storeLogo, appLogo]) => {
        if (cancelled) return;
        const file = new File([receiptPdf(receipt, storeLogo, appLogo).output("blob")], `receipt-${receiptNo(receipt.receiptNumber).slice(1)}.pdf`, { type: "application/pdf" });
        setPrepared({ receipt, file, storeLogo, appLogo });
      }).catch(() => { if (!cancelled) setPrepareError("Could not prepare the store logo. Retry to create the complete receipt."); });
    }
    return () => { cancelled = true; };
  }, [receipt, retry]);
  if (!receipt) return null;
  const r = receipt;
  const ready = prepared?.receipt === r ? prepared : null;

  const download = () => {
    if (!ready) return;
    const url = URL.createObjectURL(ready.file);
    const link = document.createElement("a"); link.href = url; link.download = ready.file.name; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  const print = () => {
    if (!ready) return;
    const doc = receiptPdf(r, ready.storeLogo, ready.appLogo); doc.autoPrint();
    const url = URL.createObjectURL(doc.output("blob"));
    const popup = window.open(url, "_blank");
    if (!popup) toast.error("Allow pop-ups to print, or download the PDF.");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  const share = async () => {
    if (!ready) return;
    try {
      const result = await shareReceiptFile(ready.file, `Receipt ${receiptNo(r.receiptNumber)}`);
      if (result === "unsupported") { download(); toast.info("PDF downloaded. Attach it to the customer's WhatsApp chat."); }
    } catch (error) { if (!(error instanceof Error) || error.name !== "AbortError") toast.error("Couldn't share receipt"); }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm max-h-[85dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>Receipt {receiptNo(r.receiptNumber)}</DialogTitle></DialogHeader>
        <div className="rounded-lg border border-dashed border-border p-4 text-sm space-y-2 bg-muted/30">
          <div className="text-center break-words">
            {r.storeLogo && <img src={getCdnImageUrl(r.storeLogo)} alt={r.storeName} className="w-12 h-12 object-contain mx-auto mb-2" loading="lazy" />}
            <p className="font-bold text-base">{r.storeName}</p>
            {r.storeLocation && <p className="text-xs text-muted-foreground">{r.storeLocation}</p>}
            {r.storePhone && <p className="text-xs text-muted-foreground">{r.storePhone}</p>}
            <p className="text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleString()}</p>
            {r.customerName && <p className="text-xs">Customer: {r.customerName}</p>}
          </div>
          <div className="border-t border-dashed border-border pt-2 space-y-2">
            {r.items.map((item, index) => (
              <div key={index} className="flex justify-between gap-2">
                <span className="min-w-0 break-words">{item.quantity} × {item.name}
                  {[item.color, item.size, item.material].filter(Boolean).length > 0 && <span className="block text-xs text-muted-foreground">{[item.color, item.size, item.material].filter(Boolean).join(" / ")}</span>}
                </span>
                <span className="shrink-0">₵{Number(item.line_total).toFixed(2)}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-dashed border-border pt-2 space-y-1">
            <div className="flex justify-between"><span>Subtotal</span><span>₵{r.subtotal.toFixed(2)}</span></div>
            {r.discount > 0 && <div className="flex justify-between"><span>Discount</span><span>-₵{r.discount.toFixed(2)}</span></div>}
            <div className="flex justify-between font-bold text-base"><span>Total</span><span>₵{r.total.toFixed(2)}</span></div>
            <div className="flex justify-between text-muted-foreground"><span>Paid by</span><span>{PAYMENT_LABELS[r.paymentMethod]}</span></div>
            {r.paymentMethod === "cash" && <>
              <div className="flex justify-between text-muted-foreground"><span>Received</span><span>₵{(r.amountReceived ?? r.total).toFixed(2)}</span></div>
              <div className="flex justify-between text-muted-foreground"><span>Change</span><span>₵{r.changeDue.toFixed(2)}</span></div>
            </>}
          </div>
          <div className="border-t border-dashed border-border pt-3 text-center">
            <img src={jayeeLogo} alt="Jayee Express" className="h-8 w-auto object-contain mx-auto" />
            <p className="text-xs text-muted-foreground mt-1">Powered by Jayee Express</p>
          </div>
        </div>
        {prepareError ? <div role="alert" className="text-sm text-destructive">{prepareError}<Button variant="outline" onClick={() => setRetry(value => value + 1)}>Retry receipt</Button></div> : <p className="text-xs text-muted-foreground">{ready ? "Choose WhatsApp and the customer in your phone's share menu. If file sharing is unavailable, attach the downloaded PDF manually." : "Preparing receipt PDF…"}</p>}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" disabled={!ready} onClick={print}><Printer />Print</Button>
          <Button variant="outline" disabled={!ready} onClick={download}><Download />PDF</Button>
          <Button variant="outline" disabled={!ready} onClick={share}><MessageCircle />WhatsApp</Button>
          <Button disabled={!ready} onClick={share}><Share2 />Share</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
export default ReceiptDialog;
