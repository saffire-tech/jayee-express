import { cur, curLabel } from "@/lib/money";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useSearchParams } from "@/lib/router-compat";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { posInputSchema, posResultSchema, buildPosReceipt, type PosSaleInput, type PosSaleWithItems, type PosResult } from "@/lib/posData";
import { usePosSummary } from "@/hooks/usePosSummary";
import BarcodeScanner from "@/components/pos/BarcodeScanner";
import { findBarcode, canAddBarcodeUnit, posProductSuggestions } from "@/lib/barcode";
import { prepareScanSound } from "@/lib/scanSound";
import { useIsMobile } from "@/hooks/use-mobile";
import { ScanBarcode } from "lucide-react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

interface Variant { barcode?: string | null | undefined; id: string; color: string | null; size: string | null; material: string | null; stock: number; price: number | null }
interface PosProduct { barcode?: string | null | undefined; id: string; name: string; price: number; stock: number | null; image_url: string | null; images: string[] | null; is_active: boolean; product_variants: Variant[] }
interface CartLine { key: string; product: PosProduct; variant?: Variant | undefined; quantity: number; unitPrice: number; available: number }

const variantLabel = (v?: Variant) => (v ? [v.color, v.size, v.material].filter(Boolean).join(" / ") : "");

const SellerPOS = () => {
  const { user, loading: authLoading } = useAuth();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const search = params.get("q") ?? "";
  const isMobile = useIsMobile();
  const tab = params.get("tab") ?? "sell";
  const page = Math.max(0, Number(params.get("page")) || 0);
  const setParam = (k: string, v: string) => setParams((previous) => {
    const p = new URLSearchParams(previous); v ? p.set(k, v) : p.delete(k); return p;
  }, { replace: true });

  const [scannerOpen, setScannerOpen] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [pickFor, setPickFor] = useState<PosProduct | null>(null);
  const [discount, setDiscount] = useState("");
  const [discountMode, setDiscountMode] = useState<DiscountMode>("amount");
  const [payment, setPayment] = useState<"cash" | "momo" | "card">("cash");
  const [received, setReceived] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const online = useOnlineStatus();
  const [pendingRetry, setPendingRetry] = useState<PosSaleInput | null>(null);
  const inFlight = useRef(false);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const storeQ = useQuery({
    queryKey: ["pos-store", user?.id],
    enabled: !!user,
    queryFn: async () => {
      if (!user) throw new Error("Sign in to continue");
      const { data, error } = await supabase.from("stores").select("id,name,phone,location,user_id,logo_url").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const store = storeQ.data;

  const summary = usePosSummary(store?.id);
  const productsQ = useQuery({
    queryKey: ["pos-products", store?.id], enabled: !!store,
    refetchInterval: 60000,
    queryFn: async () => {
      if (!store) throw new Error("Store is required");
      const all: PosProduct[] = [];
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await supabase.from("products")
          .select("id,name,price,stock,image_url,images,is_active,barcode,product_variants(id,color,size,material,stock,price,barcode)")
          .eq("store_id", store.id).eq("is_active", true).order("name").order("id").range(offset, offset + 499);
        if (error) throw error;
        all.push(...(data ?? []).map(p => ({...p, is_active: p.is_active ?? false})));
        if ((data?.length ?? 0) < 500) return all;
      }
    },
  });
  const salesQ = useQuery({
    queryKey: ["pos-sales", store?.id, page], enabled: !!store && tab === "history",
    queryFn: async () => {
      if (!store) throw new Error("Store is required");
      const { data, error, count } = await supabase.from("pos_sales")
        .select("*, pos_sale_items(*)", { count: "exact" }).eq("store_id", store.id)
        .order("created_at", { ascending: false }).order("id").range(page * 50, page * 50 + 49);
      if (error) throw error;
      return { sales: (data ?? []) as PosSaleWithItems[], count: count ?? 0 };
    },
  });

  useEffect(() => {
    // Never carry a previous owner's cart or customer details across accounts.
    setCart([]); setPendingRetry(null); setReceipt(null); setCustomerName(""); setCustomerPhone("");
  }, [user?.id]);

  const filtered = useMemo(() => {
    return posProductSuggestions(productsQ.data ?? [], search, isMobile);
  }, [productsQ.data, search, isMobile]);

  const totals = computePosTotals(cart, parseFloat(discount) || 0, discountMode, payment === "cash" ? parseFloat(received) || 0 : undefined);

  const stockOf = (p: PosProduct) => p.product_variants?.length
    ? Math.min(p.stock ?? Infinity, p.product_variants.reduce((s, v) => s + (v.stock || 0), 0)) : p.stock;

  const addLine = (product: PosProduct, variant?: Variant) => {
    const key = variant ? `${product.id}:${variant.id}` : product.id;
    const available = Math.min(product.stock ?? Infinity, variant?.stock ?? Infinity);
    setCart((c) => {
      const ex = c.find((l) => l.key === key);
      const inCart = ex?.quantity ?? 0;
      const productCount = c.filter((l) => l.product.id === product.id).reduce((n, l) => n + l.quantity, 0);
      if (productCount + 1 > (product.stock ?? Infinity) || inCart + 1 > available) { toast.error(`Only ${available} in stock`); return c; }
      if (ex) return c.map((l) => (l.key === key ? { ...l, quantity: l.quantity + 1 } : l));
      return [...c, { key, product, variant, quantity: 1, unitPrice: Number(variant?.price ?? product.price), available }];
    });
  };
  const scanCode = (code: string) => {
    if (frozen) return "Sale is being confirmed. Finish this sale before adding items.";
    const match = findBarcode<PosProduct, Variant>(productsQ.data ?? [], code);
    if (!match) return "No product with this barcode";
    const { product, variant } = match;
    if (!variant && product.product_variants.length) { setScannerOpen(false); setPickFor(product); return "Choose a variety for this product."; }
    const key = variant ? `${product.id}:${variant.id}` : product.id;
    const count = cart.filter(l => l.product.id === product.id).reduce((n,l) => n+l.quantity,0);
    const lineCount = cart.find(l => l.key === key)?.quantity ?? 0;
    if (!canAddBarcodeUnit(product.stock, variant?.stock, count, lineCount)) return "Cannot add: stock limit reached";
    addLine(product, variant);
    return `Added: ${product.name}${variant ? ' / ' + variantLabel(variant) : ''} ×${lineCount+1}`;
  };
  const onProduct = (p: PosProduct) => {
    p.product_variants?.length ? setPickFor(p) : addLine(p);
    if (isMobile) setParam("q", "");
  };
  const changeQty = (key: string, d: number) => setCart((c) => c.flatMap((l) => {
    if (l.key !== key) return [l];
    const q = l.quantity + d;
    const fresh = productsQ.data?.find((p) => p.id === l.product.id);
    const vstock = fresh?.product_variants.find((v) => v.id === l.variant?.id)?.stock ?? l.available;
    const available = Math.min(fresh?.stock ?? l.available, vstock);
    const productCount = c.filter((x) => x.product.id === l.product.id).reduce((n, x) => n + x.quantity, 0) + d;
    if (q > available || productCount > (fresh?.stock ?? Infinity)) { toast.error(`Only ${l.available} in stock`); return [l]; }
    return q < 1 ? [] : [{ ...l, quantity: q }];
  }));

  const saleMutation = useMutation({
    mutationFn: async (input: PosSaleInput) => {
      const { data, error } = await supabase.rpc("create_pos_sale", input);
      if (error) {
        // Database rejection means the transaction rolled back. Network errors may
        // have committed, so keep this request unchanged for an idempotent retry.
        if (error.code && error.code !== "" && !error.message.includes("Failed to fetch")) setPendingRetry(null);
        throw error;
      }
      return posResultSchema.parse(data) as PosResult;
    },
    onSuccess: (result) => {
      if (!store) return;
      setReceipt(buildPosReceipt(store, result.sale, result.items));
      setCart([]); setDiscount(""); setReceived(""); setCustomerName(""); setCustomerPhone(""); setPendingRetry(null);
      toast.success(`Sale ${receiptNo(result.sale.receipt_number)} completed`);
      const low = cart.filter((l) => Number.isFinite(l.available) && l.available - l.quantity <= 5);
      if (low.length) toast.warning(`Low stock: ${low.map((l) => `${l.product.name} (${Math.max(l.available - l.quantity, 0)} left)`).join(", ")}`);
      void qc.invalidateQueries({ queryKey: ["pos-products"] });
      void qc.invalidateQueries({ queryKey: ["pos-sales"] });
      void qc.invalidateQueries({ queryKey: ["pos-sales-summary"] });
      window.dispatchEvent(new Event("inventory-updated"));
    },
    onError: (error) => {
      toast.error(error.message || "Sale could not be confirmed. Retry to check the same sale.");
      void qc.invalidateQueries({ queryKey: ["pos-products"] });
    },
  });
  const submitting = saleMutation.isPending;
  const frozen = submitting || !!pendingRetry;
  const completeSale = async () => {
    if (!store || !cart.length || inFlight.current || !online) return;
    if (!pendingRetry && payment === "cash" && totals.shortBy > 0) { toast.error(`Cash received is ${cur()}${totals.shortBy.toFixed(2)} short`); return; }
    const input = posInputSchema.safeParse(pendingRetry ?? {
      _store_id: store.id, _request_id: crypto.randomUUID(),
      _items: cart.map((l) => ({ product_id: l.product.id, variant_id: l.variant?.id ?? null, quantity: l.quantity })),
      _discount: Number(discount) || 0, _discount_mode: discountMode, _payment_method: payment,
      _amount_received: payment === "cash" ? Number(received) || 0 : totals.total,
      _customer_name: customerName, _customer_phone: customerPhone,
    });
    if (!input.success) { toast.error(input.error.issues[0]?.message ?? "Check sale details"); return; }
    inFlight.current = true;
    setPendingRetry(input.data as PosSaleInput);
    try { await saleMutation.mutateAsync(input.data as PosSaleInput); } catch { /* mutation reports the error */ }
    finally { inFlight.current = false; }
  };

  if (authLoading || (user && storeQ.isLoading)) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  if (!user) return <Navigate to="/auth?next=/seller/pos" replace />;
  if (storeQ.isError) return <div className="min-h-screen flex flex-col items-center justify-center gap-4"><p>Could not load your store.</p><Button onClick={() => storeQ.refetch()}>Try again</Button></div>;
  if (!store || store.user_id !== user.id) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-lg font-semibold">The POS is only available to shop owners.</p>
      <Button asChild><Link to="/seller">Go to My Store</Link></Button>
    </div>
  );

  const todayTotal = summary.data?.today_revenue ?? 0;
  const todaySales = summary.data?.today_sales ?? 0;

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-6">
      <header className="sticky top-0 z-30 bg-card border-b border-border">
        <div className="container mx-auto px-4 h-14 flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild><Link to="/seller" aria-label="Back to My Store"><ArrowLeft className="h-5 w-5" /></Link></Button>
          <div className="min-w-0">
            <h1 className="font-bold leading-tight truncate">Point of Sale</h1>
            <p className="text-xs text-muted-foreground truncate">{store.name}</p>
          </div>
          <div className="ml-auto text-right">
            <p className="text-xs text-muted-foreground">Today</p>
            <p className="font-bold text-primary">{cur()}{todayTotal.toFixed(2)}</p>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-4">
        {!online && <p className="mb-4 text-sm text-destructive" role="alert">Connect to the internet to complete a sale.</p>}
        {!!pendingRetry && !submitting && <p className="mb-4 text-sm text-destructive" role="alert">Sale not yet confirmed. Retry the same sale before starting another.</p>}
        {summary.isError && <p className="mb-3 text-sm text-destructive">Sales totals are unavailable. <Button variant="link" size="sm" onClick={() => summary.refetch()}>Retry</Button></p>}
        <Tabs value={tab} onValueChange={(v) => setParam("tab", v === "sell" ? "" : v)}>
          <TabsList className="mb-4">
            <TabsTrigger value="sell">Sell</TabsTrigger>
            <TabsTrigger value="history">Sales history</TabsTrigger>
          </TabsList>

          <TabsContent value="sell">
            <div className="grid lg:grid-cols-[1fr_380px] gap-4">
              <section>
                <div className="flex gap-2 mb-3"><div className="relative flex-1 min-w-0">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input aria-label="Search products" placeholder="Search name or barcode…" value={search} onChange={(e) => setParam("q", e.target.value)} className="pl-9" onKeyDown={e => { if (e.key === "Enter" && search.trim()) { e.preventDefault(); const result = scanCode(search); result.startsWith("Added:") ? toast.success(result) : toast.info(result); setParam("q", ""); } }} />
                </div><Button variant="outline" disabled={frozen || !productsQ.data} onClick={() => { prepareScanSound(); setScannerOpen(true); }}><ScanBarcode className="h-4 w-4 mr-1" />Scan</Button></div>
                {productsQ.isError ? <div role="alert" className="py-8 text-center"><p>Could not load products.</p><Button variant="outline" onClick={() => productsQ.refetch()}>Try again</Button></div> : isMobile && !search.trim() ? (
                  <p className="text-xs text-muted-foreground mb-3">Scan a barcode or type to find a product.</p>
                ) : productsQ.isLoading ? <Loader2 className="h-6 w-6 animate-spin mx-auto mt-10 text-primary" /> : isMobile ? (
                  <div className="mb-3">
                    {filtered.length === 0 ? <p className="text-sm text-muted-foreground py-3">No products found</p> : <div className="rounded-lg border border-border divide-y divide-border overflow-hidden" aria-label="Product suggestions">
                      {filtered.map(p => {
                        const stock = stockOf(p);
                        const out = stock !== null && stock <= 0;
                        return <Button key={p.id} variant="ghost" disabled={out || frozen} onClick={() => onProduct(p)} className="w-full h-auto rounded-none justify-between gap-3 px-3 py-2 text-left whitespace-normal">
                          <span className="min-w-0"><span className="block text-sm font-medium line-clamp-1">{p.name}</span><span className="block text-xs text-muted-foreground">{out ? "Out of stock" : stock === null ? "Available" : `${stock} left`}{p.product_variants.length ? " · Choose variety" : ""}</span></span>
                          <span className="shrink-0 text-sm font-semibold text-primary">{cur()}{Number(p.price).toFixed(2)}</span>
                        </Button>;
                      })}
                    </div>}
                  </div>
                ) : filtered.length === 0 ? (
                  <div className="text-center text-muted-foreground py-16"><Package className="h-10 w-10 mx-auto mb-2" />No products found</div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                    {filtered.map((p) => {
                      const stock = stockOf(p);
                      const out = stock !== null && stock <= 0;
                      return (
                        <Button variant="ghost" key={p.id} disabled={out || frozen} onClick={() => onProduct(p)}
                          className="h-auto w-full flex-col gap-0 p-0 text-left items-stretch whitespace-normal bg-card border border-border rounded-lg overflow-hidden hover:border-primary disabled:opacity-50">
                          <div className="aspect-square w-full bg-muted">
                            <img src={getCdnImageUrl(p.images?.[0] || p.image_url)} alt={p.name} loading="lazy" className="w-full h-full object-contain" />
                          </div>
                          <div className="p-2">
                            <p className="text-sm font-medium line-clamp-2">{p.name}</p>
                            <div className="flex items-center justify-between mt-1">
                              <span className="font-bold text-primary text-sm">{cur()}{Number(p.price).toFixed(2)}</span>
                              <Badge variant={out ? "destructive" : stock !== null && stock <= 5 ? "secondary" : "outline"} className="text-[10px]">
                                {out ? "Out" : stock === null ? "—" : `${stock} left`}
                              </Badge>
                            </div>
                          </div>
                        </Button>
                      );
                    })}
                  </div>
                )}
              </section>

              <aside className="lg:border-l border-border lg:pl-4 h-fit lg:sticky lg:top-20">
              <fieldset disabled={frozen} className="space-y-4 min-w-0">
                <h2 className="font-semibold flex items-center gap-2"><ShoppingCart className="h-4 w-4" />Current sale</h2>
                {cart.length === 0 ? <p className="text-sm text-muted-foreground">{isMobile ? "Scan or choose a suggestion to add an item." : "Tap a product to add it."}</p> : (
                  <ul className="space-y-2 max-h-72 overflow-y-auto">
                    {cart.map((l) => (
                      <li key={l.key} className="flex items-center gap-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{l.product.name}</p>
                          {l.variant && <p className="text-xs text-muted-foreground truncate">{variantLabel(l.variant)}</p>}
                          <p className="text-xs">{cur()}{l.unitPrice.toFixed(2)} × {l.quantity} = <b>{cur()}{(l.unitPrice * l.quantity).toFixed(2)}</b></p>
                        </div>
                        <Button size="icon" variant="outline" className="h-7 w-7" aria-label="Decrease" disabled={frozen} onClick={() => changeQty(l.key, -1)}><Minus className="h-3 w-3" /></Button>
                        <span className="w-6 text-center text-sm">{l.quantity}</span>
                        <Button size="icon" variant="outline" className="h-7 w-7" aria-label="Increase" disabled={frozen} onClick={() => changeQty(l.key, 1)}><Plus className="h-3 w-3" /></Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Remove" disabled={frozen} onClick={() => changeQty(l.key, -l.quantity)}><Trash2 className="h-3 w-3" /></Button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="space-y-1">
                  <Label htmlFor="pos-discount">Discount</Label>
                  <div className="flex gap-2">
                    <Input id="pos-discount" type="number" step="0.01" min="0" max={discountMode === "percent" ? 100 : undefined} inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" />
                    <div className="flex rounded-md border border-border overflow-hidden">
                      {(["amount", "percent"] as const).map((m) => (
                        <Button key={m} size="sm" variant={discountMode === m ? "default" : "ghost"} aria-pressed={discountMode === m} onClick={() => setDiscountMode(m)}>{m === "amount" ? curLabel() : "%"}</Button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <Label>Payment method</Label>
                  <div className="grid grid-cols-3 gap-1">
                    {(["cash", "momo", "card"] as const).map((m) => (
                      <Button key={m} type="button" size="sm" className="px-1" aria-pressed={payment === m} variant={payment === m ? "default" : "outline"} onClick={() => setPayment(m)}>{PAYMENT_LABELS[m]}</Button>
                    ))}
                  </div>
                </div>

                {payment === "cash" && (
                  <div className="space-y-1">
                    <Label htmlFor="pos-received">Cash received ({curLabel()})</Label>
                    <Input id="pos-received" type="number" step="0.01" min="0" inputMode="decimal" value={received} onChange={(e) => setReceived(e.target.value)} placeholder={totals.total.toFixed(2)} />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <Input maxLength={100} aria-label="Customer name" placeholder="Customer name (optional)" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
                  <Input maxLength={30} aria-label="Customer phone" placeholder="Phone (optional)" inputMode="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
                </div>

                <div className="border-t border-border pt-3 space-y-1 text-sm">
                  <div className="flex justify-between"><span>Subtotal</span><span>{cur()}{totals.subtotal.toFixed(2)}</span></div>
                  {totals.discount > 0 && <div className="flex justify-between"><span>Discount</span><span>-{cur()}{totals.discount.toFixed(2)}</span></div>}
                  <div className="flex justify-between text-lg font-bold"><span>Total</span><span>{cur()}{totals.total.toFixed(2)}</span></div>
                  {payment === "cash" && received !== "" && (totals.shortBy > 0
                    ? <div className="flex justify-between text-destructive"><span>Short by</span><span>{cur()}{totals.shortBy.toFixed(2)}</span></div>
                    : <div className="flex justify-between text-primary font-semibold"><span>Change</span><span>{cur()}{totals.change.toFixed(2)}</span></div>)}
                </div>

              </fieldset>
                <Button className="w-full mt-4" size="lg" disabled={!cart.length || submitting || !online || (!pendingRetry && payment === "cash" && (received === "" || totals.shortBy > 0))} onClick={completeSale}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <ReceiptIcon className="h-4 w-4 mr-2" />}{pendingRetry && !submitting ? "Retry sale" : "Complete sale"}
                </Button>
              </aside>
            </div>
          </TabsContent>

          <TabsContent value="history">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
              <div className="bg-card border border-border rounded-lg p-4"><p className="text-xs text-muted-foreground">Sales today</p><p className="text-xl font-bold">{todaySales}</p></div>
              <div className="bg-card border border-border rounded-lg p-4"><p className="text-xs text-muted-foreground">Revenue today</p><p className="text-xl font-bold">{cur()}{todayTotal.toFixed(2)}</p></div>
            </div>
            {salesQ.isError ? <div role="alert"><p>Could not load sales history.</p><Button onClick={() => salesQ.refetch()}>Try again</Button></div> : salesQ.isLoading ? <Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" /> : (salesQ.data?.sales ?? []).length === 0 ? (
              <p className="text-muted-foreground text-center py-10">No in-store sales yet.</p>
            ) : (
              <ul className="divide-y divide-border bg-card border border-border rounded-lg">
                {(salesQ.data?.sales ?? []).map((s) => (
                  <li key={s.id}>
                    <Button variant="ghost" className="w-full h-auto rounded-none flex items-center gap-3 p-3 text-left whitespace-normal hover:bg-muted/50" onClick={() => setReceipt(buildPosReceipt(store, s, s.pos_sale_items))}>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium">{receiptNo(s.receipt_number)} {s.customer_name && <span className="text-muted-foreground font-normal">· {s.customer_name}</span>}</p>
                        <p className="text-xs text-muted-foreground">{new Date(s.created_at).toLocaleString()} · {s.pos_sale_items?.length ?? 0} item(s) · {PAYMENT_LABELS[s.payment_method]}</p>
                      </div>
                      <span className="font-bold">{cur()}{Number(s.total).toFixed(2)}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {(salesQ.data?.count ?? 0) > 50 && <div className="flex justify-between items-center mt-4">
              <Button variant="outline" disabled={page === 0} onClick={() => setParam("page", String(page - 1))}>Previous</Button>
              <span className="text-sm">Page {page + 1}</span>
              <Button variant="outline" disabled={(page + 1) * 50 >= (salesQ.data?.count ?? 0)} onClick={() => setParam("page", String(page + 1))}>Next</Button>
            </div>}
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={!!pickFor} onOpenChange={(o) => !o && setPickFor(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Choose variant — {pickFor?.name}</DialogTitle></DialogHeader>
          <div className="grid gap-2">
            {pickFor?.product_variants.map((v) => (
              <Button key={v.id} variant="outline" disabled={(v.stock ?? 0) <= 0 || frozen} className="justify-between h-auto py-3 whitespace-normal text-left gap-2"
                onClick={() => { addLine(pickFor, v); setPickFor(null); }}>
                <span>{variantLabel(v) || "Default"}</span>
                <span className="text-xs text-muted-foreground">{cur()}{Number(v.price ?? pickFor.price).toFixed(2)} · {v.stock ?? 0} left</span>
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <BarcodeScanner open={scannerOpen} onOpenChange={setScannerOpen} onScan={scanCode} continuous />
      <ReceiptDialog receipt={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
};

export default SellerPOS;
