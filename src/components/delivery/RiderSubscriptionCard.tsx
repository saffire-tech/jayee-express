import { cur } from "@/lib/money";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, Truck } from "lucide-react";
import { toast } from "sonner";
import { format, differenceInDays } from "date-fns";
import MoMoPaymentDialog from "@/components/payments/MoMoPaymentDialog";
import { RIDER_WEEKLY_FEE } from "@/lib/deliveryFee";

const RiderSubscriptionCard = ({ onPaid }: { onPaid?: () => void }) => {
  const { user, country } = useAuth();
  const feeKey = country === "KE" ? "rider_weekly_fee_ke" : "rider_weekly_fee";
  const [sub, setSub] = useState<any>(null);
  const [fee, setFee] = useState(RIDER_WEEKLY_FEE);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [payOpen, setPayOpen] = useState(false);

  const load = async () => {
    if (!user) return;
    const [{ data: subs }, { data: setting }] = await Promise.all([
      supabase
        .from("delivery_subscriptions")
        .select("*")
        .eq("user_id", user.id)
        .order("expires_at", { ascending: false })
        .limit(1),
      supabase.from("platform_settings").select("value").eq("key", feeKey).maybeSingle(),
    ]);
    setSub(subs?.[0] || null);
    // Kenya has no built-in fee: until the admin sets one, riders cannot pay.
    setFee(Number(setting?.value) || (country === "KE" ? 0 : RIDER_WEEKLY_FEE));
    setLoading(false);
  };

  useEffect(() => {
    load();
    if (!user) return;
    const channel = supabase.channel(`rider-weekly-fee-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "platform_settings", filter: `key=eq.${feeKey}` }, () => { load(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, feeKey]);

  const handleRenew = () => setPayOpen(true);

  if (loading) return <Loader2 className="h-5 w-5 animate-spin" />;

  const isActive = sub && sub.status === "active" && new Date(sub.expires_at) > new Date();
  const daysLeft = sub ? differenceInDays(new Date(sub.expires_at), new Date()) : 0;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Truck className="h-4 w-4 text-primary" />
          Rider Subscription
        </CardTitle>
        {isActive ? (
          <Badge variant="outline" className="border-green-600 text-green-600">Active</Badge>
        ) : (
          <Badge variant="destructive">Inactive</Badge>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="text-sm text-muted-foreground">
          Weekly fee: <span className="font-semibold text-foreground">{fee > 0 ? `${cur()}${fee.toFixed(2)}` : "not set yet"}</span>
        </div>
        {isActive ? (
          <div className="text-sm">
            Renews on <span className="font-medium">{format(new Date(sub.expires_at), "MMM d, yyyy")}</span>
            <span className="text-muted-foreground"> ({daysLeft} days left)</span>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            You're inactive. Pay your weekly subscription to receive deliveries from your shops.
          </p>
        )}
        <Button onClick={handleRenew} disabled={paying || fee <= 0} className="w-full" variant="hero">
          {paying && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          {isActive ? "Renew Now" : "Pay & Activate"}
        </Button>
      </CardContent>

      <MoMoPaymentDialog
        open={payOpen}
        onOpenChange={setPayOpen}
        amount={fee}
        title="Pay your rider fee"
        description={`You are paying ${cur()}${fee.toFixed(2)} for one week.`}
        functionName="initialize-delivery-subscription"
        body={{ weeks: 1 }}
        onSuccess={async () => {
          toast.success("Subscription activated");
          await load();
          onPaid?.();
        }}
      />
    </Card>
  );
};

export default RiderSubscriptionCard;
