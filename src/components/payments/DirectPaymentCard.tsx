import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Copy, Check, Smartphone, Clock, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

interface Details { momo_number: string; momo_provider: string | null; account_name: string | null; store_name: string; amount: number }

const networkLabel = (p?: string | null) =>
  !p ? "Mobile Money" : /mtn/i.test(p) ? "MTN MoMo" : /voda|telecel/i.test(p) ? "Telecel Cash" : /airtel|tigo/i.test(p) ? "AirtelTigo Money" : p;

/** Shown to the buyer of a direct-MoMo order. The number only loads once the shop has confirmed. */
const DirectPaymentCard = ({ orderId, status, paymentStatus }: { orderId: string; status: string; paymentStatus?: string | null }) => {
  const [details, setDetails] = useState<Details | null>(null);
  const [copied, setCopied] = useState(false);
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

  const copy = async () => {
    await navigator.clipboard.writeText(details.momo_number);
    setCopied(true);
    toast.success("Number copied");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-lg border-2 border-primary/40 bg-primary/5 p-4 space-y-3">
      <div className="flex items-center gap-2 font-semibold">
        <Smartphone className="h-4 w-4 text-primary" /> Pay {details.store_name} by MoMo
      </div>
      <div className="flex items-center justify-between gap-3 rounded-md bg-background p-3 border border-border">
        <div>
          <p className="text-xs text-muted-foreground">{networkLabel(details.momo_provider)}</p>
          <p className="text-lg font-bold tracking-wide">{details.momo_number}</p>
          {details.account_name && <p className="text-xs text-muted-foreground">Name: {details.account_name}</p>}
        </div>
        <Button size="sm" variant="outline" onClick={copy} aria-label="Copy MoMo number">
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          <span className="ml-1">{copied ? "Copied" : "Copy"}</span>
        </Button>
      </div>
      <ol className="text-sm text-muted-foreground list-decimal pl-5 space-y-1">
        <li>Open your MoMo app or dial your network's MoMo code.</li>
        <li>Send <span className="font-semibold text-foreground">₵{Number(details.amount).toLocaleString()}</span> to the number above.</li>
        <li>Use <span className="font-semibold text-foreground">#{orderId.slice(0, 8)}</span> as the reference.</li>
      </ol>
      <p className="text-xs text-muted-foreground">The shop will mark your order as paid once they receive it.</p>
    </div>
  );
};

export default DirectPaymentCard;
