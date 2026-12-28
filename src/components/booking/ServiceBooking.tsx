import { cur } from "@/lib/money";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@/lib/router-compat";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Scissors, Users, Clock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { getCdnImageUrl } from "@/lib/cdn";
import { next7Days, buildSlots, toISODate } from "@/lib/menuDays";
import MoMoPaymentDialog from "@/components/payments/MoMoPaymentDialog";
import { db, hhmm, Service, ServiceSettings } from "./bookingApi";

const ServiceBooking = ({ storeId, ownerId }: { storeId: string; ownerId: string }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [service, setService] = useState<Service | null>(null);
  const [kind, setKind] = useState<"queue" | "slot">("queue");
  const [date, setDate] = useState(toISODate(new Date()));
  const [slot, setSlot] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pay, setPay] = useState<{ bookingId: string; amount: number } | null>(null);

  const { data } = useQuery({
    queryKey: ["service-booking", storeId],
    queryFn: async () => {
      const [{ data: services }, { data: settings }, { data: queue }] = await Promise.all([
        db.from("services").select("*").eq("store_id", storeId).eq("is_active", true).order("sort_order"),
        db.from("service_settings").select("*").eq("store_id", storeId).maybeSingle(),
        db.rpc("queue_length", { _store_id: storeId }),
      ]);
      return { services: (services || []) as Service[], settings: settings as ServiceSettings | null, queue: (queue as number) ?? 0 };
    },
    refetchInterval: 30000,
  });

  const settings = data?.settings;
  const days = useMemo(() => next7Days().filter((d) => settings?.open_days?.includes(d.iso)), [settings]);

  const { data: taken } = useQuery({
    queryKey: ["taken-slots", storeId, date],
    enabled: !!service && kind === "slot",
    queryFn: async () => {
      const { data } = await db.rpc("taken_slots", { _store_id: storeId, _date: date });
      return new Map<string, number>((data || []).map((r: any) => [hhmm(r.slot_start), r.taken]));
    },
  });

  useEffect(() => { setSlot(null); }, [date, kind, service?.id]);

  const open = (s: Service) => {
    if (!user) { toast.error("Please sign in to book"); navigate("/auth"); return; }
    if (user.id === ownerId) { toast.info("This is your shop — manage bookings from My Store"); return; }
    setService(s);
    setKind(settings?.queue_enabled ? "queue" : "slot");
    setDate(settings?.queue_enabled ? toISODate(new Date()) : days[0]?.date || toISODate(new Date()));
  };

  const now = new Date();
  const slots = service && settings ? buildSlots(hhmm(settings.open_time), hhmm(settings.close_time), service.duration_min)
    .filter((t) => date !== toISODate(now) || t > `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`) : [];

  const book = async () => {
    if (!service) return;
    setSubmitting(true);
    const { data: res, error } = await db.rpc("create_booking", {
      _service_id: service.id, _kind: kind, _date: kind === "queue" ? toISODate(new Date()) : date, _slot_start: kind === "slot" ? slot : null,
    });
    setSubmitting(false);
    if (error) { toast.error(error.message); return; }
    setService(null);
    if (Number(res?.deposit) > 0) setPay({ bookingId: res.booking_id, amount: Number(res.deposit) });
    else { toast.success("You're booked!"); navigate("/bookings"); }
  };

  if (!data) return null;
  if (!settings || (!settings.queue_enabled && !settings.slots_enabled) || data.services.length === 0) {
    return (
      <section className="container mx-auto px-4 py-8">
        <div className="rounded-xl border border-border bg-card p-6 text-center text-muted-foreground">This shop hasn't opened online bookings yet.</div>
      </section>
    );
  }

  return (
    <section className="container mx-auto px-4 py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Scissors className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-bold">Book a service</h2>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          {settings.queue_enabled && <Badge variant="secondary" className="gap-1"><Users className="h-3 w-3" /> {data.queue} waiting now</Badge>}
          <Badge variant="outline" className="gap-1"><Clock className="h-3 w-3" /> Open {hhmm(settings.open_time)}–{hhmm(settings.close_time)}</Badge>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {data.services.map((s) => (
          <div key={s.id} className="flex gap-4 rounded-2xl border border-border bg-card p-4">
            {s.image_url && <img src={getCdnImageUrl(s.image_url)} alt={s.name} className="h-20 w-20 rounded-xl object-cover" loading="lazy" />}
            <div className="flex min-w-0 flex-1 flex-col">
              <h3 className="font-semibold">{s.name}</h3>
              {s.description && <p className="text-sm text-muted-foreground line-clamp-2">{s.description}</p>}
              <p className="mt-1 text-sm text-muted-foreground">{s.duration_min} min · {cur()}{Number(s.price).toFixed(2)}</p>
              {Number(s.deposit) > 0 && <p className="text-xs text-muted-foreground">Deposit {cur()}{Number(s.deposit).toFixed(2)} to book</p>}
              <Button size="sm" className="mt-3 self-start" onClick={() => open(s)}>Book</Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={!!service} onOpenChange={(o) => !o && setService(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Book {service?.name}</DialogTitle>
            <DialogDescription>
              {Number(service?.deposit) > 0
                ? `Pay a ${cur()}${Number(service?.deposit).toFixed(2)} deposit to hold your place. It comes off your bill, and it can't be refunded if you cancel or don't show up.`
                : "Booking is free. Pay at the shop."}
            </DialogDescription>
          </DialogHeader>
          {settings.queue_enabled && settings.slots_enabled && (
            <div className="grid grid-cols-2 gap-2">
              <Button variant={kind === "queue" ? "default" : "outline"} onClick={() => setKind("queue")}>Join today's queue</Button>
              <Button variant={kind === "slot" ? "default" : "outline"} onClick={() => setKind("slot")}>Pick a time</Button>
            </div>
          )}
          {kind === "queue" ? (
            <p className="rounded-lg bg-muted p-3 text-sm">{data.queue} {data.queue === 1 ? "person is" : "people are"} waiting now. We'll notify you when you're two away and when you're next, so you know when to leave home.</p>
          ) : (
            <div className="space-y-3">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {days.map((d) => (
                  <button key={d.date} onClick={() => setDate(d.date)} aria-pressed={date === d.date}
                    className={cn("min-w-[64px] rounded-lg border px-2 py-1.5 text-center text-sm", date === d.date ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
                    <span className="block text-xs">{d.label}</span><span className="font-bold">{d.day}</span>
                  </button>
                ))}
              </div>
              <div className="grid max-h-56 grid-cols-4 gap-2 overflow-y-auto">
                {slots.map((t) => {
                  const full = (taken?.get(t) || 0) >= settings.slot_capacity;
                  return (
                    <Button key={t} size="sm" variant={slot === t ? "default" : "outline"} disabled={full} onClick={() => setSlot(t)}>{t}</Button>
                  );
                })}
                {slots.length === 0 && <p className="col-span-4 text-sm text-muted-foreground">No times left this day.</p>}
              </div>
            </div>
          )}
          <Button variant="hero" onClick={book} disabled={submitting || (kind === "slot" && !slot)}>
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {Number(service?.deposit) > 0 ? "Continue to deposit" : "Confirm booking"}
          </Button>
        </DialogContent>
      </Dialog>

      {pay && (
        <MoMoPaymentDialog
          open={!!pay}
          onOpenChange={(o) => { if (!o) { setPay(null); navigate("/bookings"); } }}
          amount={pay.amount}
          title="Pay booking deposit"
          description={`Deposit of ${cur()}${pay.amount.toFixed(2)}. Not refundable if you cancel or miss your turn.`}
          functionName="initialize-booking-deposit"
          body={{ booking_id: pay.bookingId }}
          onSuccess={() => { toast.success("Booking confirmed"); setPay(null); navigate("/bookings"); }}
        />
      )}
    </section>
  );
};
export default ServiceBooking;
