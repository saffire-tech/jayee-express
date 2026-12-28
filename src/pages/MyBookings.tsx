import { cur } from "@/lib/money";
import { useEffect, useState } from "react";
import { Link } from "@/lib/router-compat";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Navbar from "@/components/layout/Navbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CalendarClock, Loader2, Users } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { formatMenuDate } from "@/lib/menuDays";
import MoMoPaymentDialog from "@/components/payments/MoMoPaymentDialog";
import { db, hhmm, STATUS_LABEL, Booking } from "@/components/booking/bookingApi";

const ACTIVE = ["pending_deposit", "waiting", "called"];

const Position = ({ id }: { id: string }) => {
  const { data } = useQuery({
    queryKey: ["booking-position", id],
    queryFn: async () => (await db.rpc("booking_position", { _booking_id: id })).data,
    refetchInterval: 20000,
  });
  if (!data) return null;
  if (data.status === "called") return <p className="rounded-lg bg-primary p-3 font-semibold text-primary-foreground">It's your turn — go in now!</p>;
  if (data.status !== "waiting") return null;
  const ahead = data.ahead as number;
  return (
    <div className="rounded-lg bg-muted p-3">
      <p className="flex items-center gap-2 text-lg font-bold"><Users className="h-5 w-5 text-primary" />{ahead === 0 ? "You're next" : `${ahead} ${ahead === 1 ? "person" : "people"} ahead of you`}</p>
      <p className="text-sm text-muted-foreground">
        {data.now_serving ? `Now serving #${data.now_serving}. ` : ""}
        {ahead <= 1 ? "Time to leave for the shop." : "Stay home — we'll notify you when you're two away."}
      </p>
    </div>
  );
};

const MyBookings = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [pay, setPay] = useState<Booking | null>(null);

  const { data: bookings, isLoading } = useQuery({
    queryKey: ["my-bookings", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await db.from("bookings")
        .select("*, services(name, duration_min), stores(name, slug, location)")
        .eq("customer_id", user!.id).order("created_at", { ascending: false }).limit(50);
      return (data || []) as (Booking & { services: any; stores: any })[];
    },
  });

  useEffect(() => {
    if (!user) return;
    const ch = db.channel(`my-bookings-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings", filter: `customer_id=eq.${user.id}` }, () => {
        qc.invalidateQueries({ queryKey: ["my-bookings"] });
        qc.invalidateQueries({ queryKey: ["booking-position"] });
      }).subscribe();
    return () => { db.removeChannel(ch); };
  }, [user?.id, qc]);

  const cancel = async (b: Booking) => {
    if (!confirm(Number(b.deposit_amount) > 0 ? "Cancel this booking? Your deposit will not be refunded." : "Cancel this booking?")) return;
    const { error } = await db.rpc("cancel_my_booking", { _booking_id: b.id });
    if (error) { toast.error(error.message); return; }
    toast.success("Booking cancelled");
    qc.invalidateQueries({ queryKey: ["my-bookings"] });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto max-w-2xl px-4 pt-28 pb-24">
        <h1 className="mb-6 flex items-center gap-2 text-2xl font-bold"><CalendarClock className="h-6 w-6 text-primary" /> My bookings</h1>
        {!user ? <p className="text-muted-foreground">Please <Link to="/auth" className="text-primary underline">sign in</Link> to see your bookings.</p>
          : isLoading ? <Loader2 className="h-6 w-6 animate-spin" />
          : !bookings?.length ? <p className="text-muted-foreground">No bookings yet. Find a service provider in <Link to="/stores" className="text-primary underline">Stores</Link>.</p>
          : (
            <div className="space-y-4">
              {bookings.map((b) => {
                const active = ACTIVE.includes(b.status);
                return (
                  <div key={b.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Link to={`/store/${b.stores?.slug || b.store_id}`} className="font-semibold hover:text-primary">{b.stores?.name}</Link>
                        <p className="text-sm text-muted-foreground">{b.services?.name} · {formatMenuDate(b.booking_date)}{b.kind === "slot" ? ` at ${hhmm(b.slot_start)}` : " · live queue"}</p>
                      </div>
                      <div className="text-right">
                        {b.queue_number && <p className="text-2xl font-bold text-primary">#{b.queue_number}</p>}
                        <Badge variant={active ? "default" : "secondary"}>{STATUS_LABEL[b.status] || b.status}</Badge>
                      </div>
                    </div>
                    {(b.status === "waiting" || b.status === "called") && <Position id={b.id} />}
                    {active && (
                      <div className="flex gap-2">
                        {b.status === "pending_deposit" && <Button size="sm" variant="hero" onClick={() => setPay(b)}>Pay {cur()}{Number(b.deposit_amount).toFixed(2)} deposit</Button>}
                        <Button size="sm" variant="outline" onClick={() => cancel(b)}>Cancel</Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
      </main>
      {pay && (
        <MoMoPaymentDialog open={!!pay} onOpenChange={(o) => !o && setPay(null)} amount={Number(pay.deposit_amount)}
          title="Pay booking deposit" description="Not refundable if you cancel or miss your turn."
          functionName="initialize-booking-deposit" body={{ booking_id: pay.id }}
          onSuccess={() => { setPay(null); toast.success("Booking confirmed"); qc.invalidateQueries({ queryKey: ["my-bookings"] }); }} />
      )}
    </div>
  );
};
export default MyBookings;
