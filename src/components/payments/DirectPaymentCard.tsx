import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Copy, Check, Smartphone, Clock, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

interface Details { momo_number: string; momo_provider: string | null; account_name: string | null; store_name: string; amount: number }

const networkLabel = (p?: string | null) =>
  !p ? "Mobile Money" : /mtn/i.test(p) ? "MTN MoMo" : /voda|telecel/i.test(p) ? "Telecel Cash" : /airtel|tigo/i.test(p) ? "AirtelTigo Money" : p;

/** Shown to the buyer of a direct-MoMo order. The number only loads once the shop has confirmed. */
const DirectPaymentCard = ({ orderId, status, paymentStatus, reference: bookingReference }: { orderId: string; status: string; paymentStatus?: string | null | undefined; reference?: string | null | undefined }) => {
  const [details, setDetails] = useState<Details | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const confirmed = status === "confirmed" || status === "completed";

  useEffect(() => {
    if (!confirmed || paymentStatus === "paid_direct") return;
    (supabase.rpc as any)("get_direct_payment_details", { _order_id: orderId }).then(({ data }: any) => {
      setDetails(Array.isArray(data) && data[0] ? data[0] : null);
    });
  }, [orderId, confirmed, paymentStatus]);

  if (status === "cancelled") return null;

  if (paymentStatus === "paid_direct") {
    return (
      <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 text-primary" /> The shop confirmed your MoMo payment.
      </div>
    );
  }

  if (!confirmed) {
    return (
      <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm flex items-center gap-2">
        <Clock className="h-4 w-4 text-primary" /> Waiting for the shop to confirm. You'll see their MoMo number here to pay.
      </div>
    );
  }

  if (!details) return null;

  const reference = bookingReference || `#${orderId.slice(0, 8)}`;
  const amountText = `₵${Number(details.amount).toLocaleString()}`;
  const network = networkLabel(details.momo_provider);

  const copyText = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
    }
    setCopied(key);
    toast.success(`${label} copied`);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 2000);
  };

  const CopyBtn = ({ k, text, label }: { k: string; text: string; label: string }) => (
    <Button size="sm" variant="outline" onClick={() => copyText(k, text, label)} aria-label={`Copy ${label.toLowerCase()}`}>
      {copied === k ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      <span className="ml-1">{copied === k ? "Copied" : "Copy"}</span>
    </Button>
  );

  const Row = ({ title, value, k, copyValue, sub }: { title: string; value: string; k: string; copyValue: string; sub?: string | null | undefined }) => (
    <div className="flex items-center justify-between gap-3 rounded-md bg-background p-3 border border-border">
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{title}</p>
        <p className="text-lg font-bold tracking-wide break-all">{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </div>
      <CopyBtn k={k} text={copyValue} label={title.split(" ")[0] ?? title} />
    </div>
  );

  const all = `MoMo: ${details.momo_number} (${network}) · Amount: ${amountText} · Reference: ${reference}`;

  return (
    <div className="rounded-lg border-2 border-primary/40 bg-primary/5 p-4 space-y-3">
      <div className="flex items-center gap-2 font-semibold">
        <Smartphone className="h-4 w-4 text-primary" /> Pay {details.store_name} by MoMo
      </div>
      <Row title={`Number · ${network}`} value={details.momo_number} k="number" copyValue={details.momo_number} sub={details.account_name ? `Name: ${details.account_name}` : null} />
      <Row title="Amount" value={amountText} k="amount" copyValue={String(Number(details.amount))} />
      <Row title="Reference" value={reference} k="reference" copyValue={reference} />
      <Button className="w-full" onClick={() => copyText("all", all, "Payment details")}>
        {copied === "all" ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
        {copied === "all" ? "All details copied" : "Copy all details"}
      </Button>
      <p className="text-xs text-muted-foreground">Send the amount to the number with the reference. The shop will mark your order as paid once they receive it.</p>
    </div>
  );
};

export default DirectPaymentCard;
