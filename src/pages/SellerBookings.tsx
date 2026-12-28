import { cur, curLabel } from "@/lib/money";
import { useEffect, useState } from "react";
import { Link } from "@/lib/router-compat";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Navbar from "@/components/layout/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, BellRing, Check, Loader2, Plus, Trash2, UserX } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { WEEKDAYS, toISODate, formatMenuDate } from "@/lib/menuDays";
import ImageUpload from "@/components/seller/ImageUpload";
import { sendPushNotification } from "@/lib/pushNotifications";
import { db, hhmm, STATUS_LABEL, Booking, Service, ServiceSettings } from "@/components/booking/bookingApi";

const DEFAULT_SETTINGS = { queue_enabled: true, slots_enabled: false, open_time: "08:00", close_time: "20:00", open_days: [1, 2, 3, 4, 5, 6], slot_capacity: 1 };

const SellerBookings = () => {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: store, isLoading } = useQuery({
    queryKey: ["my-service-store", user?.id],
    enabled: !!user,
    queryFn: async () => (await db.from("stores").select("id, name, store_type").eq("user_id", user!.id).limit(1).maybeSingle()).data,
  });

  if (!user) return <Shell><p>Please <Link to="/auth" className="text-primary underline">sign in</Link>.</p></Shell>;
  if (isLoading) return <Shell><Loader2 className="h-6 w-6 animate-spin" /></Shell>;
  if (!store) return <Shell><p>You don't have a shop yet.</p></Shell>;
  if (store.store_type !== "service") return <Shell><p>Set your shop type to Service provider in <Link to="/seller" className="text-primary underline">My Store → Settings</Link> to use bookings.</p></Shell>;

  return (
    <Shell>
      <h1 className="mb-6 text-2xl font-bold">{store.name} — Bookings</h1>
      <Tabs defaultValue="queue">
        <TabsList className="mb-6">
          <TabsTrigger value="queue">Today's line</TabsTrigger>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="services">Services</TabsTrigger>
          <TabsTrigger value="settings">Hours & settings</TabsTrigger>
        </TabsList>
        <TabsContent value="queue"><TodayQueue storeId={store.id} /></TabsContent>
        <TabsContent value="upcoming"><Upcoming storeId={store.id} /></TabsContent>
        <TabsContent value="services"><ServicesManager storeId={store.id} /></TabsContent>
        <TabsContent value="settings"><SettingsForm storeId={store.id} onSaved={() => qc.invalidateQueries()} /></TabsContent>
      </Tabs>
    </Shell>
  );
};

const Shell = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen bg-background">
    <Navbar />
    <main className="container mx-auto max-w-4xl px-4 pt-28 pb-24">
      <Link to="/seller" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="h-4 w-4" /> My Store</Link>
      {children}
    </main>
  </div>
);

const useStoreBookings = (storeId: string, key: string, build: (q: any) => any) => {
  const qc = useQueryClient();
  useEffect(() => {
    const ch = db.channel(`store-bookings-${key}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings", filter: `store_id=eq.${storeId}` },
        () => qc.invalidateQueries({ queryKey: ["store-bookings", storeId] }))
      .subscribe();
    return () => { db.removeChannel(ch); };
  }, [storeId, key, qc]);
  return useQuery({
    queryKey: ["store-bookings", storeId, key],
    queryFn: async () => {
      const { data } = await build(db.from("bookings").select("*, services(name)").eq("store_id", storeId));
      const rows = (data || []) as (Booking & { services: any })[];
      const ids = [...new Set(rows.map((r) => r.customer_id))];
      const { data: people } = ids.length ? await db.from("public_profiles").select("user_id, full_name").in("user_id", ids) : { data: [] };
      const names = new Map((people || []).map((p: any) => [p.user_id, p.full_name]));
      return rows.map((r) => ({ ...r, customer_name: (names.get(r.customer_id) as string) || "Customer" }));
    },
  });
};

const TodayQueue = ({ storeId }: { storeId: string }) => {
  const qc = useQueryClient();
  const today = toISODate(new Date());
  const [busy, setBusy] = useState(false);
  const { data: rows, isLoading } = useStoreBookings(storeId, "today", (q) =>
    q.eq("booking_date", today).in("status", ["waiting", "called", "served", "no_show"]).order("sort_at"));

  const waiting = rows?.filter((r) => r.status === "waiting") || [];
  const called = rows?.filter((r) => r.status === "called") || [];
  const done = rows?.filter((r) => r.status === "served" || r.status === "no_show") || [];

  const callNext = async () => {
    setBusy(true);
    const { data, error } = await db.rpc("call_next_booking", { _store_id: storeId });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    if (!data?.called) { toast.info("Nobody is waiting"); return; }
    toast.success("Customer called");
    for (const n of data.notify || []) {
      sendPushNotification(n.customer_id, { title: "Booking update", body: "Your place in line has changed", data: { type: "booking" as any, bookingId: n.booking_id, url: "/bookings" } });
    }
    qc.invalidateQueries({ queryKey: ["store-bookings", storeId] });
  };

  const mark = async (id: string, status: "served" | "no_show") => {
    const { error } = await db.rpc("mark_booking", { _booking_id: id, _status: status });
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["store-bookings", storeId] });
  };

  if (isLoading) return <Loader2 className="h-6 w-6 animate-spin" />;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
        <div>
          <p className="text-3xl font-bold">{waiting.length}</p>
          <p className="text-sm text-muted-foreground">waiting · {done.filter((d) => d.status === "served").length} served today</p>
        </div>
        <Button variant="hero" size="lg" onClick={callNext} disabled={busy || waiting.length === 0} className="gap-2">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />} Call next
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">Calling next tells that customer to come in, and tells the next two to leave home.</p>
      {[...called, ...waiting].map((b) => (
        <div key={b.id} className={cn("flex flex-wrap items-center gap-3 rounded-xl border p-3", b.status === "called" ? "border-primary bg-primary/10" : "border-border bg-card")}>
          <span className="w-12 text-2xl font-bold text-primary">#{b.queue_number}</span>
          <div className="min-w-0 flex-1">
            <p className="font-medium">{b.customer_name}</p>
            <p className="text-sm text-muted-foreground">{b.services?.name} · {b.kind === "slot" ? hhmm(b.slot_start) : "queue"}{Number(b.deposit_amount) > 0 ? ` · ${cur()}${Number(b.deposit_amount).toFixed(2)} deposit paid` : ""}</p>
          </div>
          <Badge variant={b.status === "called" ? "default" : "secondary"}>{STATUS_LABEL[b.status]}</Badge>
          <Button size="sm" variant="outline" className="gap-1" onClick={() => mark(b.id, "served")}><Check className="h-4 w-4" /> Served</Button>
          <Button size="sm" variant="ghost" className="gap-1" onClick={() => mark(b.id, "no_show")}><UserX className="h-4 w-4" /> No-show</Button>
        </div>
      ))}
      {called.length + waiting.length === 0 && <p className="text-muted-foreground">No one in line right now.</p>}
      {done.length > 0 && (
        <div>
          <h3 className="mb-2 font-semibold">Finished</h3>
          {done.map((b) => <p key={b.id} className="text-sm text-muted-foreground">#{b.queue_number} {b.customer_name} — {STATUS_LABEL[b.status]}</p>)}
        </div>
      )}
    </div>
  );
};

const Upcoming = ({ storeId }: { storeId: string }) => {
  const today = toISODate(new Date());
  const { data: rows, isLoading } = useStoreBookings(storeId, "upcoming", (q) =>
    q.gt("booking_date", today).eq("status", "waiting").order("sort_at"));
  if (isLoading) return <Loader2 className="h-6 w-6 animate-spin" />;
  if (!rows?.length) return <p className="text-muted-foreground">No upcoming bookings.</p>;
  return (
    <div className="space-y-2">
      {rows.map((b) => (
        <div key={b.id} className="flex items-center justify-between rounded-xl border border-border bg-card p-3">
          <div><p className="font-medium">{b.customer_name}</p><p className="text-sm text-muted-foreground">{b.services?.name}</p></div>
          <p className="text-right text-sm">{formatMenuDate(b.booking_date)}<br /><strong>{hhmm(b.slot_start)}</strong></p>
        </div>
      ))}
    </div>
  );
};

const emptyService = { name: "", description: "", price: "", duration_min: "30", deposit: "0", image_url: null as string | null };

const ServicesManager = ({ storeId }: { storeId: string }) => {
  const qc = useQueryClient();
  const [form, setForm] = useState(emptyService);
  const [saving, setSaving] = useState(false);
  const { data: services } = useQuery({
    queryKey: ["owner-services", storeId],
    queryFn: async () => ((await db.from("services").select("*").eq("store_id", storeId).order("sort_order")).data || []) as Service[],
  });

  const add = async () => {
    if (!form.name.trim() || !form.price) { toast.error("Enter a name and price"); return; }
    setSaving(true);
    const { error } = await db.from("services").insert({
      store_id: storeId, name: form.name.trim(), description: form.description || null, image_url: form.image_url,
      price: Number(form.price), duration_min: Number(form.duration_min) || 30, deposit: Number(form.deposit) || 0,
      sort_order: services?.length || 0,
    });
    setSaving(false);
    if (error) { console.error(error); toast.error(`Couldn't add the service: ${error.message}`); return; }
    setForm(emptyService);
    qc.invalidateQueries({ queryKey: ["owner-services", storeId] });
  };
  const update = async (id: string, patch: Partial<Service>) => {
    const { error } = await db.from("services").update(patch).eq("id", id);
    if (error) { console.error(error); toast.error(`Couldn't save: ${error.message}`); }
    qc.invalidateQueries({ queryKey: ["owner-services", storeId] });
  };
  const remove = async (id: string) => {
    const { error } = await db.from("services").delete().eq("id", id);
    if (error) return update(id, { is_active: false }); // keep history if already booked
    qc.invalidateQueries({ queryKey: ["owner-services", storeId] });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        {services?.map((s) => (
          <div key={s.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{s.name}</p>
              <p className="text-sm text-muted-foreground">{cur()}{Number(s.price).toFixed(2)} · {s.duration_min} min · deposit {cur()}{Number(s.deposit).toFixed(2)}</p>
            </div>
            <Label className="flex items-center gap-2 text-sm">On <Switch checked={s.is_active} onCheckedChange={(v) => update(s.id, { is_active: v })} /></Label>
            <Button size="icon" variant="ghost" aria-label={`Delete ${s.name}`} onClick={() => remove(s.id)}><Trash2 className="h-4 w-4" /></Button>
          </div>
        ))}
        {!services?.length && <p className="text-muted-foreground">Add your first service below.</p>}
      </div>
      <div className="space-y-4 rounded-2xl border border-border bg-card p-4">
        <h3 className="font-semibold">Add a service</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><Label htmlFor="svc-name">Name</Label><Input id="svc-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Haircut" /></div>
          <div><Label htmlFor="svc-desc">Description</Label><Input id="svc-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div><Label htmlFor="svc-price">Price ({curLabel()})</Label><Input id="svc-price" type="number" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
          <div><Label htmlFor="svc-dur">Minutes it takes</Label><Input id="svc-dur" type="number" min="5" value={form.duration_min} onChange={(e) => setForm({ ...form, duration_min: e.target.value })} /></div>
          <div><Label htmlFor="svc-dep">Deposit to book ({curLabel()})</Label><Input id="svc-dep" type="number" min="0" value={form.deposit} onChange={(e) => setForm({ ...form, deposit: e.target.value })} />
            <p className="mt-1 text-xs text-muted-foreground">Never refunded if the customer cancels or doesn't show up.</p></div>
          <div><Label>Picture</Label><ImageUpload currentImageUrl={form.image_url} onImageUploaded={(url) => setForm({ ...form, image_url: url })} onImageRemoved={() => setForm({ ...form, image_url: null })} /></div>
        </div>
        <Button onClick={add} disabled={saving} className="gap-2">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Add service</Button>
      </div>
    </div>
  );
};

const SettingsForm = ({ storeId, onSaved }: { storeId: string; onSaved: () => void }) => {
  const [s, setS] = useState<Omit<ServiceSettings, "store_id"> | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    db.from("service_settings").select("*").eq("store_id", storeId).maybeSingle().then(({ data }: any) =>
      setS(data ? { ...data, open_time: hhmm(data.open_time), close_time: hhmm(data.close_time) } : DEFAULT_SETTINGS));
  }, [storeId]);
  if (!s) return <Loader2 className="h-6 w-6 animate-spin" />;

  const save = async () => {
    if (s.open_time >= s.close_time) { toast.error("Closing time must be after opening time"); return; }
    setSaving(true);
    const { error } = await db.from("service_settings").upsert({ store_id: storeId, ...s, open_days: [...s.open_days].sort() });
    setSaving(false);
    if (error) { console.error(error); toast.error(`Couldn't save settings: ${error.message}`); return; }
    toast.success("Settings saved");
    onSaved();
  };

  return (
    <div className="space-y-5 rounded-2xl border border-border bg-card p-4">
      <Label className="flex items-center justify-between"><span><span className="block font-medium">Live queue</span><span className="text-sm text-muted-foreground">Customers join today's line and get a number</span></span>
        <Switch checked={s.queue_enabled} onCheckedChange={(v) => setS({ ...s, queue_enabled: v })} /></Label>
      <Label className="flex items-center justify-between"><span><span className="block font-medium">Time slots</span><span className="text-sm text-muted-foreground">Customers pick a time up to a week ahead</span></span>
        <Switch checked={s.slots_enabled} onCheckedChange={(v) => setS({ ...s, slots_enabled: v })} /></Label>
      <div className="grid gap-3 sm:grid-cols-3">
        <div><Label htmlFor="open">Opens</Label><Input id="open" type="time" value={s.open_time} onChange={(e) => setS({ ...s, open_time: e.target.value })} /></div>
        <div><Label htmlFor="close">Closes</Label><Input id="close" type="time" value={s.close_time} onChange={(e) => setS({ ...s, close_time: e.target.value })} /></div>
        <div><Label htmlFor="cap">People per time slot</Label><Input id="cap" type="number" min="1" max="20" value={s.slot_capacity} onChange={(e) => setS({ ...s, slot_capacity: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })} /></div>
      </div>
      <div>
        <Label className="mb-2 block">Open days</Label>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((d) => {
            const on = s.open_days.includes(d.iso);
            return <Button key={d.iso} size="sm" type="button" aria-pressed={on} variant={on ? "default" : "outline"}
              onClick={() => setS({ ...s, open_days: on ? s.open_days.filter((x) => x !== d.iso) : [...s.open_days, d.iso] })}>{d.short}</Button>;
          })}
        </div>
      </div>
      <Button onClick={save} disabled={saving} variant="hero">{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save</Button>
    </div>
  );
};

export default SellerBookings;
