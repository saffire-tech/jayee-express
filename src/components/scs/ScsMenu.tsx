import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { scsDate, scsIsOpen, scsCharge, scsPlateLimit } from "@/lib/scs";
import { getCdnImageUrl } from "@/lib/cdn";
import MoMoPaymentDialog from "@/components/payments/MoMoPaymentDialog";
import DirectPaymentCard from "@/components/payments/DirectPaymentCard";
interface Meal {
  id: string;
  name: string;
  price: number;
  image_url: string | null;
  menu_days?: number[] | null;
}
interface Selection {
  product_id: string;
  variant_id: string | null;
  quantity: number;
  serving_style: "package" | "eat_in";
}
export default function ScsMenu({
  storeId,
  products,
}: {
  storeId: string;
  products: Meal[];
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [selection, setSelection] = useState<Record<string, Selection>>({});
  const [method, setMethod] = useState("direct_momo");
  const [payOpen, setPayOpen] = useState(false);
  const [requestId, setRequestId] = useState<string>(() => crypto.randomUUID());
  const [clock, setClock] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  const day = scsDate(clock),
    open = scsIsOpen(clock);
  const dow = ((clock.getUTCDay() + 6) % 7) + 1;
  const dishes = products.filter((p) => p.menu_days?.includes(dow));
  const { data: variants = [], error: varError } = useQuery({
    queryKey: ["scs-varieties", storeId, user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("product_variants")
        .select("*")
        .in(
          "product_id",
          products.map((p) => p.id),
        );
      if (error) throw error;
      return data || [];
    },
    enabled: products.length > 0,
  });
  const ordersQuery = useQuery({
    queryKey: ["scs-my-orders", storeId, user?.id, day],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*,order_items(quantity,serving_style,products(name))")
        .eq("store_id", storeId)
        .eq("buyer_id", user!.id)
        .eq("scs_date", day)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user,
  });
  const requests = useQuery({
    queryKey: ["scs-my-requests", user?.id, day],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("scs_requests")
        .select("*")
        .eq("buyer_id", user!.id)
        .eq("service_date", day)
        .eq("status", "reserved");
      if (error) throw error;
      return data || [];
    },
    enabled: !!user,
  });
  const pending = (requests.data || []).find(
    (r) => r.payment_method === "online",
  );
  const unfinished = (requests.data || []).find(
    (r) => r.payment_method === "direct_momo",
  );
  const used =
    (ordersQuery.data || [])
      .filter((o) => o.status !== "cancelled")
      .reduce(
        (n, o) => n + o.order_items.reduce((s, i) => s + i.quantity, 0),
        0,
      ) + (requests.data || []).reduce((n, r) => n + r.plates, 0);
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`scs-buyer-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "orders",
          filter: `buyer_id=eq.${user.id}`,
        },
        () => qc.invalidateQueries({ queryKey: ["scs-my-orders"] }),
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
          filter: `buyer_id=eq.${user.id}`,
        },
        () => {
          qc.invalidateQueries({ queryKey: ["scs-my-orders"] });
          qc.invalidateQueries({ queryKey: ["scs-my-requests"] });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, qc]);
  const items = Object.values(selection).filter((i) => i.quantity > 0);
  const plates = items.reduce((n, i) => n + i.quantity, 0);
  const subtotal = items.reduce(
    (n, i) =>
      n +
      i.quantity *
        Number(
          variants.find((v) => v.id === i.variant_id)?.price ??
            products.find((p) => p.id === i.product_id)?.price ??
            0,
        ),
    0,
  );
  const charge = scsCharge(subtotal, method);
  const reset = () => {
    setSelection({});
    setRequestId(crypto.randomUUID());
    qc.invalidateQueries({ queryKey: ["scs-my-orders"] });
    qc.invalidateQueries({ queryKey: ["scs-my-requests"] });
  };
  const manual = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("reserve_scs_order", {
        _request_id: requestId,
        _store_id: storeId,
        _items:
          items as unknown as import("@/integrations/supabase/types").Json,
        _method: "direct_momo",
      });
      if (error) throw error;
      const { error: finishError } = await supabase.rpc("finish_scs_order", {
        _request_id: requestId,
      });
      if (finishError) throw finishError;
    },
    onSuccess: () => {
      reset();
      toast.success(
        "SCS order placed. Wait for the shop to confirm before paying.",
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const change = (id: string, patch: Partial<Selection>) =>
    setSelection((s) => ({
      ...s,
      [id]: {
        product_id: id,
        variant_id: null,
        quantity: 0,
        serving_style: "package",
        ...s[id],
        ...patch,
      },
    }));
  const missing = items.some(
    (i) => variants.some((v) => v.product_id === i.product_id) && !i.variant_id,
  );
  return (
    <section className="container mx-auto px-4 py-8 space-y-6">
      <div className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
        <h2 className="text-2xl font-bold">SMSH Catering Services</h2>
        <p className="mt-1 text-muted-foreground">
          Today’s menu · Order 9am–2pm · Package or eat in
        </p>
        <p className="mt-3 font-semibold">
          {Math.max(0, 4 - used)} of 4 plates remaining today
        </p>
        {!open && (
          <p className="mt-2 text-sm text-primary">
            Ordering is closed. Orders open at 9am and close at 2pm Ghana time.
          </p>
        )}
      </div>
      {(varError || ordersQuery.error || requests.error) && (
        <p role="alert" className="text-destructive">
          Could not load SCS details. Please refresh and try again.
        </p>
      )}
      {unfinished && (
        <div className="rounded-xl border p-4 space-y-2">
          <p>Your manual order selection is reserved.</p>
          <Button
            onClick={async () => {
              const { error } = await supabase.rpc("finish_scs_order", {
                _request_id: unfinished.id,
              });
              if (error) toast.error(error.message);
              else {
                reset();
                toast.success("SCS order placed");
              }
            }}
          >
            Finish manual SCS order
          </Button>
          <Button
            variant="outline"
            onClick={async () => {
              const { error } = await supabase.rpc("release_scs_selection", {
                _request_id: unfinished.id,
              });
              if (error) toast.error(error.message);
              else reset();
            }}
          >
            Discard unused selection
          </Button>
        </div>
      )}
      {pending && (
        <div className="rounded-xl border p-4 space-y-2">
          <p>
            A payment is waiting for confirmation. Resume it instead of placing
            another order.
          </p>
          <Button
            onClick={() => {
              setMethod("online");
              setRequestId(pending.id);
              setPayOpen(true);
            }}
          >
            Resume SCS payment
          </Button>
          <Button
            variant="outline"
            onClick={async () => {
              const { data, error } = await supabase.functions.invoke(
                "verify-payment",
                { body: { reference: `scs_${pending.id.replace(/-/g, "")}` } },
              );
              if (error) toast.error("Could not check payment");
              else {
                toast.message(
                  data?.verified
                    ? "Payment confirmed"
                    : data?.message || "Payment is pending",
                );
                reset();
              }
            }}
          >
            Check payment
          </Button>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {dishes.map((p) => {
          const row = selection[p.id];
          const options = variants.filter((v) => v.product_id === p.id);
          return (
            <article
              key={p.id}
              className="rounded-2xl border bg-card overflow-hidden"
            >
              {p.image_url && (
                <img
                  src={getCdnImageUrl(p.image_url)}
                  alt={p.name}
                  className="h-40 w-full object-cover"
                />
              )}
              <div className="p-4 space-y-3">
                <h3 className="font-bold text-lg">{p.name}</h3>
                <p className="font-bold text-primary">
                  GH¢
                  {Number(
                    variants.find((v) => v.id === row?.variant_id)?.price ??
                      p.price,
                  ).toFixed(2)}
                </p>
                {options.length > 0 && (
                  <label className="block text-sm font-medium">
                    Food variety
                    <select
                      aria-label={`Food variety for ${p.name}`}
                      className="mt-1 h-11 w-full rounded-md border bg-background px-3"
                      value={row?.variant_id || ""}
                      onChange={(e) =>
                        change(p.id, { variant_id: e.target.value || null })
                      }
                    >
                      <option value="">Choose variety</option>
                      {options.map((v) => (
                        <option key={v.id} value={v.id}>
                          {[v.color, v.size].filter(Boolean).join(" · ")} · GH¢
                          {Number(v.price ?? p.price).toFixed(2)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {variants.find((v) => v.id === row?.variant_id)?.image_url && (
                  <img
                    src={getCdnImageUrl(
                      variants.find((v) => v.id === row?.variant_id)!
                        .image_url!,
                    )}
                    alt="Selected food variety"
                    className="h-20 w-20 rounded-lg object-cover"
                  />
                )}
                <label className="block text-sm font-medium">
                  Number of plates
                  <Input
                    aria-label={`Number of plates for ${p.name}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={4}
                    className="mt-1 h-11 text-base"
                    value={row?.quantity || 0}
                    disabled={!open || !!pending}
                    onChange={(e) =>
                      change(p.id, {
                        quantity: Math.max(
                          0,
                          Math.min(4, Number(e.target.value) || 0),
                        ),
                      })
                    }
                  />
                </label>
                <label className="block text-sm font-medium">
                  Serving choice
                  <select
                    aria-label={`Serving choice for ${p.name}`}
                    className="mt-1 h-11 w-full rounded-md border bg-background px-3"
                    value={row?.serving_style || "package"}
                    onChange={(e) =>
                      change(p.id, {
                        serving_style: e.target
                          .value as Selection["serving_style"],
                      })
                    }
                  >
                    <option value="package">Package</option>
                    <option value="eat_in">Eat in</option>
                  </select>
                </label>
              </div>
            </article>
          );
        })}
      </div>
      {!dishes.length && (
        <p className="rounded-xl border p-6 text-muted-foreground">
          No meals are on today’s menu.
        </p>
      )}
      <div className="max-w-lg rounded-2xl border bg-card p-5 space-y-3">
        <h3 className="font-bold text-lg">Your SCS order</h3>
        <label className="block text-sm font-medium">
          Payment method
          <select
            aria-label="SCS payment method"
            className="mt-1 h-11 w-full rounded-md border bg-background px-3"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            disabled={!!pending}
          >
            <option value="direct_momo">Pay manually by MoMo</option>
            <option value="online">Pay in app (adds 3%)</option>
          </select>
        </label>
        <p>
          {plates} plates · Meals GH¢{subtotal.toFixed(2)}
        </p>
        {method === "online" && (
          <p>Paystack charge (3%): GH¢{charge.toFixed(2)}</p>
        )}
        <p className="text-xl font-bold">
          Total: GH¢{(subtotal + charge).toFixed(2)}
        </p>
        {plates > 0 && !scsPlateLimit(used, plates) && (
          <p role="alert" className="text-destructive">
            You can order only 4 plates per day.
          </p>
        )}
        <Button
          className="w-full"
          disabled={
            !user ||
            !open ||
            !!pending ||
            !scsPlateLimit(used, plates) ||
            missing ||
            manual.isPending ||
            ordersQuery.isLoading ||
            requests.isLoading ||
            !!varError ||
            !!ordersQuery.error ||
            !!requests.error
          }
          onClick={() =>
            method === "online" ? setPayOpen(true) : manual.mutate()
          }
        >
          {manual.isPending ? "Placing order…" : "Place SCS order"}
        </Button>
        <p className="text-xs text-muted-foreground">
          Manual payment details appear after shop confirmation. Use your #scs
          booking code as the reference.
        </p>
      </div>
      <div className="space-y-3">
        <h3 className="text-xl font-bold">Your SCS orders today</h3>
        {ordersQuery.data?.map((o) => (
          <article key={o.id} className="rounded-xl border p-4 space-y-2">
            <p className="font-bold">
              {o.scs_code} · {o.status} · GH¢{Number(o.total_amount).toFixed(2)}
            </p>
            {o.order_items.map((i, n) => (
              <p key={n} className="text-sm">
                {i.quantity} × {i.products?.name} ·{" "}
                {i.serving_style === "eat_in" ? "Eat in" : "Package"}
              </p>
            ))}
            {o.status === "completed" && (
              <p className="font-medium text-primary">
                Your food is ready. Come and pick it up.
              </p>
            )}
            {o.payment_method === "direct_momo" && (
              <DirectPaymentCard
                orderId={o.id}
                status={o.status}
                paymentStatus={o.payment_status}
                reference={o.scs_code}
              />
            )}
          </article>
        ))}
      </div>
      <MoMoPaymentDialog
        open={payOpen}
        onOpenChange={setPayOpen}
        amount={
          pending
            ? Number(pending.subtotal) + Number(pending.charge)
            : subtotal + charge
        }
        title="Pay for your SCS meals"
        functionName="initialize-scs-payment"
        body={{
          request_id: requestId,
          store_id: storeId,
          items: pending ? pending.items : items,
        }}
        onSuccess={() => {
          setPayOpen(false);
          reset();
          toast.success("SCS payment confirmed");
        }}
      />
    </section>
  );
}
