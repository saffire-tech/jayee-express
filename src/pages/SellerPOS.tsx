import { useMemo, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ArrowLeft, Loader2, Minus, Plus, Search, ShoppingCart, Trash2, Receipt as ReceiptIcon, Package } from "lucide-react";
import { toast } from "sonner";
import { getCdnImageUrl } from "@/lib/cdn";
import { computePosTotals, type DiscountMode } from "@/lib/pos";
import ReceiptDialog from "@/components/pos/ReceiptDialog";
import { receiptNo, PAYMENT_LABELS, type ReceiptData } from "@/lib/posReceipt";

interface Variant { id: string; color: string | null; size: string | null; material: string | null; stock: number; price: number | null }
interface PosProduct { id: string; name: string; price: number; stock: number | null; image_url: string | null; images: string[] | null; is_active: boolean; product_variants: Variant[] }
interface CartLine { key: string; product: PosProduct; variant?: Variant; quantity: number; unitPrice: number; available: number }

const variantLabel = (v?: Variant) => (v ? [v.color, v.size, v.material].filter(Boolean).join(" / ") : "");

const SellerPOS = () => {
  const { user, loading: authLoading } = useAuth();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const search = params.get("q") ?? "";
  const tab = params.get("tab") ?? "sell";
  const setParam = (k: string, v: string) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); setParams(p, { replace: true }); };

  const [cart, setCart] = useState<CartLine[]>([]);
  const [pickFor, setPickFor] = useState<PosProduct | null>(null);
  const [discount, setDiscount] = useState("");
  const [discountMode, setDiscountMode] = useState<DiscountMode>("amount");
  const [payment, setPayment] = useState<"cash" | "momo" | "card">("cash");
  const [received, setReceived] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const storeQ = useQuery({
    queryKey: ["pos-store", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("stores").select("id,name,phone,location,user_id").eq("user_id", user!.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const store = storeQ.data;

  const productsQ = useQuery({
    queryKey: ["pos-products", store?.id],
    enabled: !!store,
    refetchInterval: 20000,
    queryFn: async () => {
      const { data, error } = await supabase.from("products")
        .select("id,name,price,stock,image_url,images,is_active,product_variants(id,color,size,material,stock,price)")
        .eq("store_id", store!.id).eq("is_active", true).order("name");
      if (error) throw error;
      return (data ?? []) as unknown as PosProduct[];
    },
  });

  const salesQ = useQuery({
    queryKey: ["pos-sales", store?.id],
    enabled: !!store,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("pos_sales")
        .select("*, pos_sale_items(*)").eq("store_id", store!.id).order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data as any[];
    },
  });

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (productsQ.data ?? []).filter((p) => !s || p.name.toLowerCase().includes(s));
  }, [productsQ.data, search]);

  const totals = computePosTotals(cart, parseFloat(discount) || 0, discountMode, payment === "cash" ? parseFloat(received) || 0 : undefined);

  const stockOf = (p: PosProduct) => p.product_variants?.length ? p.product_variants.reduce((s, v) => s + (v.stock || 0), 0) : p.stock;

  const addLine = (product: PosProduct, variant?: Variant) => {
    const key = variant ? `${product.id}:${variant.id}` : product.id;
    const available = variant ? variant.stock ?? 0 : product.stock ?? Infinity;
    setCart((c) => {
      const ex = c.find((l) => l.key === key);
      const inCart = ex?.quantity ?? 0;
      if (inCart + 1 > available) { toast.error(`Only ${available} in stock`); return c; }
      if (ex) return c.map((l) => (l.key === key ? { ...l, quantity: l.quantity + 1 } : l));
      return [...c, { key, product, variant, quantity: 1, unitPrice: Number(variant?.price ?? product.price), available }];
    });
  };
  const onProduct = (p: PosProduct) => (p.product_variants?.length ? setPickFor(p) : addLine(p));
  const changeQty = (key: string, d: number) => setCart((c) => c.flatMap((l) => {
    if (l.key !== key) return [l];
    const q = l.quantity + d;
    if (q > l.available) { toast.error(`Only ${l.available} in stock`); return [l]; }
    return q < 1 ? [] : [{ ...l, quantity: q }];
  }));

  const toReceipt = (sale: any): ReceiptData => ({
    storeName: store!.name, storePhone: store!.phone, storeLocation: store!.location,
    receiptNumber: sale.receipt_number, createdAt: sale.created_at,
    items: (sale.pos_sale_items ?? []).map((i: any) => ({ ...i, unit_price: Number(i.unit_price), line_total: Number(i.line_total) })),
    subtotal: Number(sale.subtotal), discount: Number(sale.discount), total: Number(sale.total),
    paymentMethod: sale.payment_method, amountReceived: sale.amount_received != null ? Number(sale.amount_received) : null,
    changeDue: Number(sale.change_due), customerName: sale.customer_name, customerPhone: sale.customer_phone,
  });

  const completeSale = async () => {
    if (!store || !cart.length) return;
    if (payment === "cash" && totals.shortBy > 0) { toast.error(`Cash received is ₵${totals.shortBy.toFixed(2)} short`); return; }
    setSubmitting(true);
    try {
      const { data, error } = await (supabase as any).rpc("create_pos_sale", {
        _store_id: store.id,
        _items: cart.map((l) => ({ product_id: l.product.id, variant_id: l.variant?.id ?? null, quantity: l.quantity })),
        _discount: totals.discount,
        _payment_method: payment,
        _amount_received: payment === "cash" ? parseFloat(received) || 0 : totals.total,
        _customer_name: customerName,
        _customer_phone: customerPhone,
      });
      if (error) throw error;
      const { data: sale } = await (supabase as any).from("pos_sales").select("*, pos_sale_items(*)").eq("id", data.sale_id).single();
      setReceipt(toReceipt(sale));
      setCart([]); setDiscount(""); setReceived(""); setCustomerName(""); setCustomerPhone("");
      toast.success(`Sale ${receiptNo(data.receipt_number)} completed`);
      qc.invalidateQueries({ queryKey: ["pos-products"] });
      qc.invalidateQueries({ queryKey: ["pos-sales"] });
      qc.invalidateQueries({ queryKey: ["pos-sales-summary"] });
    } catch (e: any) {
      toast.error(e?.message || "Sale failed");
      qc.invalidateQueries({ queryKey: ["pos-products"] });
    } finally { setSubmitting(false); }
  };

  if (authLoading || (user && storeQ.isLoading)) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  if (!user) return <Navigate to="/auth?next=/seller/pos" replace />;
  if (!store) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-lg font-semibold">The POS is only available to shop owners.</p>
      <Button asChild><Link to="/seller">Go to My Store</Link></Button>
    </div>
  );

  const today = new Date().toDateString();
  const todaySales = (salesQ.data ?? []).filter((s) => new Date(s.created_at).toDateString() === today);
  const todayTotal = todaySales.reduce((s, x) => s + Number(x.total), 0);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-card border-b border-border">
        <div className="container mx-auto px-4 h-14 flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild><Link to="/seller" aria-label="Back to My Store"><ArrowLeft className="h-5 w-5" /></Link></Button>
          <div className="min-w-0">
            <h1 className="font-bold leading-tight truncate">Point of Sale</h1>
            <p className="text-xs text-muted-foreground truncate">{store.name}</p>
          </div>
          <div className="ml-auto text-right">
            <p className="text-xs text-muted-foreground">Today</p>
            <p className="font-bold text-primary">₵{todayTotal.toFixed(2)}</p>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-4">
        <Tabs value={tab} onValueChange={(v) => setParam("tab", v === "sell" ? "" : v)}>
          <TabsList className="mb-4">
            <TabsTrigger value="sell">Sell</TabsTrigger>
            <TabsTrigger value="history">Sales history</TabsTrigger>
          </TabsList>

          <TabsContent value="sell">
            <div className="grid lg:grid-cols-[1fr_380px] gap-4">
              <section>
                <div className="relative mb-3">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input aria-label="Search products" placeholder="Search products…" value={search} onChange={(e) => setParam("q", e.target.value)} className="pl-9" />
                </div>
                {productsQ.isLoading ? <Loader2 className="h-6 w-6 animate-spin mx-auto mt-10 text-primary" /> : filtered.length === 0 ? (
                  <div className="text-center text-muted-foreground py-16"><Package className="h-10 w-10 mx-auto mb-2" />No products found</div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                    {filtered.map((p) => {
                      const stock = stockOf(p);
                      const out = stock !== null && stock <= 0;
                      return (
                        <button key={p.id} disabled={out} onClick={() => onProduct(p)}
                          className="text-left bg-card border border-border rounded-xl overflow-hidden hover:border-primary transition disabled:opacity-50 disabled:cursor-not-allowed">
                          <div className="aspect-square bg-muted">
                            <img src={getCdnImageUrl(p.images?.[0] || p.image_url)} alt={p.name} loading="lazy" className="w-full h-full object-contain" />
                          </div>
                          <div className="p-2">
                            <p className="text-sm font-medium line-clamp-2">{p.name}</p>
                            <div className="flex items-center justify-between mt-1">
                              <span className="font-bold text-primary text-sm">₵{Number(p.price).toFixed(2)}</span>
                              <Badge variant={out ? "destructive" : stock !== null && stock <= 5 ? "secondary" : "outline"} className="text-[10px]">
                                {out ? "Out" : stock === null ? "—" : `${stock} left`}
                              </Badge>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              <aside className="bg-card border border-border rounded-xl p-4 h-fit lg:sticky lg:top-20 space-y-4">
                <h2 className="font-semibold flex items-center gap-2"><ShoppingCart className="h-4 w-4" />Current sale</h2>
                {cart.length === 0 ? <p className="text-sm text-muted-foreground">Tap a product to add it.</p> : (
                  <ul className="space-y-2 max-h-72 overflow-y-auto">
                    {cart.map((l) => (
                      <li key={l.key} className="flex items-center gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{l.product.name}</p>
                          {l.variant && <p className="text-xs text-muted-foreground truncate">{variantLabel(l.variant)}</p>}
                          <p className="text-xs">₵{l.unitPrice.toFixed(2)} × {l.quantity} = <b>₵{(l.unitPrice * l.quantity).toFixed(2)}</b></p>
                        </div>
                        <Button size="icon" variant="outline" className="h-7 w-7" aria-label="Decrease" onClick={() => changeQty(l.key, -1)}><Minus className="h-3 w-3" /></Button>
                        <span className="w-6 text-center text-sm">{l.quantity}</span>
                        <Button size="icon" variant="outline" className="h-7 w-7" aria-label="Increase" onClick={() => changeQty(l.key, 1)}><Plus className="h-3 w-3" /></Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Remove" onClick={() => changeQty(l.key, -l.quantity)}><Trash2 className="h-3 w-3" /></Button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="space-y-1">
                  <Label htmlFor="pos-discount">Discount</Label>
                  <div className="flex gap-2">
                    <Input id="pos-discount" type="number" min="0" inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" />
                    <div className="flex rounded-md border border-border overflow-hidden">
                      {(["amount", "percent"] as const).map((m) => (
                        <button key={m} onClick={() => setDiscountMode(m)} className={`px-3 text-sm ${discountMode === m ? "bg-primary text-primary-foreground" : ""}`}>{m === "amount" ? "₵" : "%"}</button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <Label>Payment method</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {(["cash", "momo", "card"] as const).map((m) => (
                      <Button key={m} type="button" size="sm" variant={payment === m ? "default" : "outline"} onClick={() => setPayment(m)}>{PAYMENT_LABELS[m]}</Button>
                    ))}
                  </div>
                </div>

                {payment === "cash" && (
                  <div className="space-y-1">
                    <Label htmlFor="pos-received">Cash received (₵)</Label>
                    <Input id="pos-received" type="number" min="0" inputMode="decimal" value={received} onChange={(e) => setReceived(e.target.value)} placeholder={totals.total.toFixed(2)} />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <Input aria-label="Customer name" placeholder="Customer name (optional)" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
                  <Input aria-label="Customer phone" placeholder="Phone (optional)" inputMode="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
                </div>

                <div className="border-t border-border pt-3 space-y-1 text-sm">
                  <div className="flex justify-between"><span>Subtotal</span><span>₵{totals.subtotal.toFixed(2)}</span></div>
                  {totals.discount > 0 && <div className="flex justify-between"><span>Discount</span><span>-₵{totals.discount.toFixed(2)}</span></div>}
                  <div className="flex justify-between text-lg font-bold"><span>Total</span><span>₵{totals.total.toFixed(2)}</span></div>
                  {payment === "cash" && received !== "" && (totals.shortBy > 0
                    ? <div className="flex justify-between text-destructive"><span>Short by</span><span>₵{totals.shortBy.toFixed(2)}</span></div>
                    : <div className="flex justify-between text-primary font-semibold"><span>Change</span><span>₵{totals.change.toFixed(2)}</span></div>)}
                </div>

                <Button className="w-full" size="lg" disabled={!cart.length || submitting || (payment === "cash" && received !== "" && totals.shortBy > 0)} onClick={completeSale}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <ReceiptIcon className="h-4 w-4 mr-2" />}Complete sale
                </Button>
              </aside>
            </div>
          </TabsContent>

          <TabsContent value="history">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
              <div className="bg-card border border-border rounded-xl p-4"><p className="text-xs text-muted-foreground">Sales today</p><p className="text-xl font-bold">{todaySales.length}</p></div>
              <div className="bg-card border border-border rounded-xl p-4"><p className="text-xs text-muted-foreground">Revenue today</p><p className="text-xl font-bold">₵{todayTotal.toFixed(2)}</p></div>
            </div>
            {salesQ.isLoading ? <Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" /> : (salesQ.data ?? []).length === 0 ? (
              <p className="text-muted-foreground text-center py-10">No in-store sales yet.</p>
            ) : (
              <ul className="divide-y divide-border bg-card border border-border rounded-xl">
                {(salesQ.data ?? []).map((s) => (
                  <li key={s.id}>
                    <button className="w-full flex items-center gap-3 p-3 text-left hover:bg-muted/50" onClick={() => setReceipt(toReceipt(s))}>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium">{receiptNo(s.receipt_number)} {s.customer_name && <span className="text-muted-foreground font-normal">· {s.customer_name}</span>}</p>
                        <p className="text-xs text-muted-foreground">{new Date(s.created_at).toLocaleString()} · {s.pos_sale_items?.length ?? 0} item(s) · {PAYMENT_LABELS[s.payment_method]}</p>
                      </div>
                      <span className="font-bold">₵{Number(s.total).toFixed(2)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={!!pickFor} onOpenChange={(o) => !o && setPickFor(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Choose variant — {pickFor?.name}</DialogTitle></DialogHeader>
          <div className="grid gap-2">
            {pickFor?.product_variants.map((v) => (
              <Button key={v.id} variant="outline" disabled={(v.stock ?? 0) <= 0} className="justify-between"
                onClick={() => { addLine(pickFor, v); setPickFor(null); }}>
                <span>{variantLabel(v) || "Default"}</span>
                <span className="text-xs text-muted-foreground">₵{Number(v.price ?? pickFor.price).toFixed(2)} · {v.stock ?? 0} left</span>
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <ReceiptDialog receipt={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
};

export default SellerPOS;
